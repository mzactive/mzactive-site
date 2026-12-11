// Isolated Garmin Starter pilot helpers. No routes or production bindings.
const AUTHORIZE = 'https://connect.garmin.com/oauth2Confirm';
const TOKEN = 'https://connectapi.garmin.com/di-oauth2-service/oauth/token';
const USER = 'https://apis.garmin.com/wellness-api/rest/user/';
const MAX_AGE = 10 * 60 * 1000;
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
export class PilotError extends Error {}
const fail = reason => { throw new PilotError(reason); };
export function makeGarminPilot({enabled, ownerId, clientId, clientSecret, redirectUri, store, request = fetch, clock = Date.now}) {
  const assertOwner = session => {
    if (!enabled || !ownerId || !clientId || !clientSecret || !store || !redirectUri) fail('pilot_disabled');
    if (!session || session.userId !== ownerId || typeof session.binding !== 'string' || !session.binding) fail('not_allowed');
    const url = new URL(redirectUri);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) fail('invalid_configuration');
  };
  const checkedJson = async (url, init) => {
    try {
      const response = await request(url, {...init, redirect:'error', signal:AbortSignal.timeout(8000)});
      if (response.ok) return await response.json();
    } catch {}
    return fail('garmin_request_failed');
  };
  return {
    async start(session, {acceptedNotice = false} = {}) {
      assertOwner(session);
      if (acceptedNotice !== true) fail('consent_required');
      const verifier = random(), state = random();
      await store.insertPending(await digest(state), {
        verifier, ownerId, binding:await digest(session.binding), expiresAt:clock()+MAX_AGE,
      });
      const url = new URL(AUTHORIZE);
      url.search = new URLSearchParams({
        response_type:'code', client_id:clientId, redirect_uri:redirectUri, state,
        code_challenge:await digest(verifier), code_challenge_method:'S256',
      });
      return url.href;
    },
    async callback(session, params) {
      assertOwner(session);
      const state = params.get('state');
      if (params.getAll('state').length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(state ?? '')) fail('invalid_state');
      // Adapter must atomically delete and return only a matching, unexpired row.
      const pending = await store.consumePending(await digest(state), ownerId, await digest(session.binding), clock());
      if (!pending) fail('invalid_state');
      if (params.has('error')) fail('consent_not_granted');
      const code = params.get('code');
      if (!code || code.length > 2048 || params.getAll('code').length !== 1) fail('invalid_code');
      const tokens = await checkedJson(TOKEN, {method:'POST', body:new URLSearchParams({
        grant_type:'authorization_code', client_id:clientId, client_secret:clientSecret,
        redirect_uri:redirectUri, code, code_verifier:pending.verifier,
      })});
      if (typeof tokens?.access_token !== 'string' || !tokens.access_token) fail('invalid_provider_response');
      const headers = {Authorization:'Bearer '+tokens.access_token};
      const permissions = await checkedJson(USER+'permissions', {headers});
      if (!Array.isArray(permissions) || !permissions.includes('ACTIVITY_EXPORT')) fail('activity_consent_missing');
      const who = await checkedJson(USER+'id', {headers});
      if (typeof who?.userId !== 'string' || !who.userId || who.userId.length > 256) fail('invalid_provider_response');
      // Server-only handoff. Never return this object in an HTTP response.
      return {garminUserId:who.userId, accessToken:tokens.access_token, refreshToken:tokens.refresh_token, expiresIn:tokens.expires_in};
    },
  };
}
export function activitySummary(input, authorizedGarminUserId) {
  if (!authorizedGarminUserId || input?.userId !== authorizedGarminUserId) return null;
  const {summaryId, activityType, startTimeInSeconds, durationInSeconds, distanceInMeters} = input;
  if (typeof summaryId !== 'string' || !summaryId || summaryId.length > 256 ||
      typeof activityType !== 'string' || !/^[A-Z_0-9]{1,64}$/.test(activityType) ||
      !Number.isSafeInteger(startTimeInSeconds) || startTimeInSeconds < 0 ||
      !Number.isFinite(durationInSeconds) || durationInSeconds <= 0 ||
      !Number.isFinite(distanceInMeters) || distanceInMeters < 0) return null;
  return {id:summaryId, sport:activityType, startTimeInSeconds, durationInSeconds, distanceInMeters,
    paceSecPerKm:distanceInMeters > 0 ? Math.round(durationInSeconds * 1000 / distanceInMeters) : null};
}
