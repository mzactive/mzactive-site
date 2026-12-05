export const PURPOSE = "whatsapp_training_program_notifications";
export const VERSION = "whatsapp-training-programs-preview-v1";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COPY = Object.freeze({
  en: "I agree to receive my training program notifications from MZActive on WhatsApp. I can turn this off at any time.",
  ar: "أوافق على تلقي إشعارات برامجي التدريبية من MZActive عبر واتساب، ويمكنني إيقافها في أي وقت.",
});
const NOTICE = Object.freeze({
  en: "Preview only. No WhatsApp messages will be sent.",
  ar: "معاينة فقط. لن تُرسل أي رسائل عبر واتساب.",
});
const ATHLETE = `u.role='provider' AND COALESCE(u.account_status,'active')='active'
      AND NOT EXISTS (SELECT 1 FROM provider_profiles p WHERE p.user_id=u.id)`;

function previewEnvironment(env) {
  // Production currently configures DATA_COLLECTION_ENABLED=true. Require both prerequisites for a grant.
  return env.DATA_COLLECTION_ENABLED === "false";
}

function latestEvent(db, athleteId) {
  return db.prepare(`SELECT decision,consent_version,language,recorded_at FROM athlete_whatsapp_program_consent_events
    WHERE athlete_user_id=? AND purpose=? AND consent_version=? ORDER BY id DESC LIMIT 1`)
    .bind(athleteId,PURPOSE,VERSION).first();
}

function athleteAllowed(db, athleteId) {
  return db.prepare(`SELECT 1 FROM users u WHERE u.id=? AND ${ATHLETE}`).bind(athleteId).first();
}

function selfResult(canGrant, latest) {
  return {
    preview:true, grant_enabled:canGrant, sendable:false, phone_verification_available:false,
    purpose:PURPOSE, consent_version:VERSION, disclosure:COPY, preview_notice:NOTICE,
    state:latest?.decision==="granted"?"consent_recorded_unlinked":latest?.decision==="revoked"?"revoked":"not_granted",
    recorded_at:latest?.recorded_at??null, language:latest?.language??null,
  };
}

export async function athleteWhatsAppProgramConsentApi(request,env,user,{reply,readJson,now=Date.now}) {
  const send=(payload,status)=>reply(request,env,payload,status);
  if(!previewEnvironment(env))return send({error:"not_found"},404);
  if(!user?.id)return send({error:"unauthorized"},401);
  if(!await athleteAllowed(env.DB,user.id))return send({error:"athlete_required"},403);
  if(new URL(request.url).search) return send({error:"invalid_consent_request"},400);
  const canGrant=env.WHATSAPP_PROGRAM_CONSENT_PREVIEW==="true";
  if(request.method==="GET")return send(selfResult(canGrant,await latestEvent(env.DB,user.id)));
  let decision,language;
  if(request.method==="PUT"){
    if(!canGrant)return send({error:"consent_preview_disabled"},404);
    const body=await readJson(request);
    if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==3||
      body.granted!==true||body.consent_version!==VERSION||!["en","ar"].includes(body.language)){
      return send({error:"explicit_current_consent_required"},400);
    }
    decision="granted";language=body.language;
  }else if(request.method==="DELETE"){
    decision="revoked";language=null;
  }else return send({error:"method_not_allowed"},405);
  const timestamp=new Date(now()).toISOString();
  // Conditional append enforces idempotency under retries and rechecks self eligibility under the write.
  await env.DB.prepare(`INSERT INTO athlete_whatsapp_program_consent_events
      (athlete_user_id,purpose,consent_version,decision,language,recorded_at)
    SELECT u.id,?,?,?,COALESCE(?,(SELECT language FROM athlete_whatsapp_program_consent_events
        WHERE athlete_user_id=u.id AND purpose=? AND consent_version=? ORDER BY id DESC LIMIT 1)),?
    FROM users u WHERE u.id=? AND ${ATHLETE}
      AND COALESCE((SELECT decision FROM athlete_whatsapp_program_consent_events
        WHERE athlete_user_id=u.id AND purpose=? AND consent_version=? ORDER BY id DESC LIMIT 1),'revoked')<>?`)
    .bind(PURPOSE,VERSION,decision,language,PURPOSE,VERSION,timestamp,user.id,PURPOSE,VERSION,decision).run();
  if(!await athleteAllowed(env.DB,user.id))return send({error:"athlete_required"},403);
  return send(selfResult(canGrant,await latestEvent(env.DB,user.id)));
}

export async function coachWhatsAppProgramConsentApi(request,env,user,{reply}) {
  const send=(payload,status)=>reply(request,env,payload,status);
  if(!previewEnvironment(env)||env.WHATSAPP_PROGRAM_CONSENT_PREVIEW!=="true")return send({error:"not_found"},404);
  if(!user?.id)return send({error:"unauthorized"},401);
  if(request.method!=="GET")return send({error:"method_not_allowed"},405);
  const query=new URL(request.url).searchParams,athleteId=query.get("athlete_user_id");
  if(!athleteId||!ID.test(athleteId)||[...query].length!==1)return send({error:"invalid_athlete"},400);
  const current=await env.DB.prepare(`SELECT
      (SELECT decision FROM athlete_whatsapp_program_consent_events WHERE athlete_user_id=u.id
        AND purpose=? AND consent_version=? ORDER BY id DESC LIMIT 1) AS decision
    FROM users u JOIN coach_connections c ON c.athlete_user_id=u.id AND c.coach_user_id=?
      AND c.status='accepted' AND c.workspace_status='active'
    WHERE u.id=? AND ${ATHLETE}
      AND EXISTS (SELECT 1 FROM users owner JOIN provider_profiles p ON p.user_id=owner.id
        WHERE owner.id=c.coach_user_id AND owner.role='provider' AND COALESCE(owner.account_status,'active')='active'
          AND p.status='approved' AND p.provider_type IN ('coach','bodybuilding_coach'))`)
    .bind(PURPOSE,VERSION,user.id,athleteId).first();
  if(!current)return send({error:"coach_athlete_relationship_required"},403);
  return send({state:current.decision==="granted"?"consent_recorded_unlinked":"not_granted",sendable:false});
}
