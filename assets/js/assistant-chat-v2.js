(() => {
  if (document.getElementById('mz-assistant')) return;
  const API = window.MZACTIVE_API_BASE;
  const style = document.createElement('style');
  style.textContent = `#mz-assistant{position:fixed;inset-inline-end:calc(16px + env(safe-area-inset-right));inset-block-end:calc(74px + env(safe-area-inset-bottom));z-index:1000;font:13px/1.5 Arial,sans-serif;color:#f0f5f3}#mz-assistant *{box-sizing:border-box}#mz-assistant button,#mz-assistant textarea{font:inherit}#mz-assistant-toggle{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:7px 12px;border:1px solid #d9ac4c;border-radius:999px;background:#064541;color:#f7f1df;font-size:12px;font-weight:750;line-height:1;box-shadow:0 5px 16px #0005;cursor:pointer}#mz-assistant-toggle:hover{background:#07564f}#mz-assistant-toggle .momo-icon{width:18px;height:18px;flex:none;display:grid;place-items:center;border-radius:50%;background:#f2b718;color:#064541;font-size:11px}#mz-assistant-panel{position:absolute;inset-inline-end:0;inset-block-end:56px;width:min(348px,calc(100vw - 32px));height:min(480px,calc(100dvh - 110px));display:flex;flex-direction:column;background:#103538;border:1px solid #465048;border-radius:14px;box-shadow:0 14px 42px #000a;overflow:hidden}#mz-assistant-panel[hidden]{display:none}#mz-assistant-panel header{padding:12px 14px;background:#205456;border-bottom:1px solid #2e6567;display:flex;justify-content:space-between;align-items:center}#mz-assistant-panel header strong{color:#f2b718}#mz-assistant-close{background:transparent;color:#f0f5f3;border:0;font-size:22px;cursor:pointer}#mz-assistant-note{margin:0;padding:8px 14px;color:#c4cbc5;background:#131a16;font-size:11px;border-bottom:1px solid #2e6567}#mz-assistant-messages{padding:12px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:9px}#mz-assistant-messages p{margin:0;padding:9px 11px;border-radius:10px;max-width:92%;white-space:pre-wrap;overflow-wrap:anywhere}.mz-assistant-user{align-self:flex-end;background:#f2b718;color:#172c28}.mz-assistant-bot{align-self:flex-start;background:#205456;color:#f0f5f3}#mz-assistant-form{padding:10px;display:flex;gap:8px;border-top:1px solid #2e6567}#mz-assistant-input{flex:1;resize:none;min-height:42px;max-height:100px;padding:9px;background:#080b09;color:#fff;border:1px solid #4a554d;border-radius:8px}#mz-assistant-send{border:0;border-radius:8px;background:#f2b718;color:#172c28;font-weight:800;padding:0 13px;cursor:pointer}#mz-assistant-send:disabled{opacity:.55;cursor:wait}@media(max-width:900px){#mz-assistant{position:static;inset:auto;display:flex;justify-content:center;width:100%;margin:0 auto 8px;pointer-events:auto}#mz-assistant-toggle{width:42px;height:42px;min-height:42px;padding:0;justify-content:center}#mz-assistant-toggle .momo-icon{width:20px;height:20px}#mz-assistant-toggle .momo-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}#mz-assistant-panel{position:fixed;inset-inline:12px;inset-block-end:calc(12px + env(safe-area-inset-bottom));width:auto;height:min(62dvh,480px);max-height:calc(100dvh - 40px);border-radius:18px}}`;
  style.textContent += `#mz-assistant-invite{position:absolute;inset-inline-end:0;inset-block-end:56px;width:min(300px,calc(100vw - 32px));background:#103538;border:1px solid #d9ac4c;border-radius:12px;padding:12px;box-shadow:0 12px 30px #000a}#mz-assistant-invite[hidden]{display:none}#mz-assistant-invite strong{display:block;color:#f2b718;margin-bottom:4px}#mz-assistant-invite p{margin:0 0 10px;color:#c4cbc5;font-size:12px}#mz-assistant-invite-actions{display:flex;gap:8px}#mz-assistant-invite-actions button{min-height:44px;padding:8px 12px;border-radius:8px;cursor:pointer;font-weight:700}#mz-assistant-invite-accept{background:#f2b718;color:#111;border:0}#mz-assistant-invite-dismiss{background:transparent;color:#f0f5f3;border:1px solid #465048}.mz-assistant-providers{border-top:1px solid #2e6567;margin-top:4px;padding-top:8px}.mz-assistant-providers-title{color:#f2b718;font-weight:700;margin-bottom:4px}.mz-assistant-provider{display:block;padding:5px 0;color:#f0f5f3;text-decoration:underline;overflow-wrap:anywhere}.mz-assistant-suggestions{align-self:flex-start;max-width:92%;padding:9px 11px;border-radius:10px;background:#205456;color:#f0f5f3;overflow-wrap:anywhere}.mz-assistant-suggestions button{display:inline-block;min-height:44px;margin:8px 6px 0 0;padding:8px 10px;border:1px solid #d9ac4c;border-radius:8px;background:transparent;color:#f0f5f3;cursor:pointer;font-weight:700}`;

  // Compact, deliberately non-modal mascot. Keep the chat transport unchanged.
  style.textContent += `
  #mz-assistant{position:fixed!important;inset-inline-end:calc(12px + env(safe-area-inset-right));inset-inline-start:auto;inset-block-end:calc(64px + env(safe-area-inset-bottom));width:auto!important;margin:0!important;display:block!important;pointer-events:none;z-index:1001}
  #mz-assistant[dir=rtl]{inset-inline-end:calc(12px + env(safe-area-inset-left))}
  #mz-assistant :is(button,textarea,a,#mz-assistant-panel,#mz-assistant-invite){pointer-events:auto}
  #mz-assistant-launcher{position:relative;display:grid;justify-items:center;width:84px;isolation:isolate}
  #mz-assistant-toggle{position:relative;display:grid!important;justify-items:center;gap:0;width:78px!important;height:auto!important;min-height:44px!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;cursor:pointer;overflow:visible}
  #mz-assistant-toggle .momo-icon{display:none}
  #mz-assistant-toggle .momo-label{position:relative!important;clip:auto!important;width:auto!important;height:auto!important;overflow:visible!important;margin:0!important;padding:3px 8px!important;white-space:nowrap;background:#09272d;border:1px solid #d9ac4c;border-radius:999px;color:#f2d487;font-size:11px;line-height:1.2}
  #mz-assistant-toggle .momo-sprite{display:block;position:relative;z-index:1;width:78px;height:125.125px;background-image:url('/assets/brand/momo-workout.avif');background-size:1000% 100%;background-repeat:no-repeat;background-position:0% 0%;filter:drop-shadow(0 2px 2px #0007);transform-origin:50% 95%}
  #mz-assistant-launcher .momo-ring{position:absolute;pointer-events:none;width:68px;height:24px;bottom:17px;border:1px solid #e8c779;border-radius:50%;opacity:0;box-shadow:0 0 9px #e8c77966}
  #mz-assistant.momo-enter .momo-ring{animation:momoPortal 1.3s ease-out both}
  #mz-assistant.momo-enter .momo-sprite{animation:momoRise .75s .15s ease-out both}
  #mz-assistant.momo-gesture .momo-sprite{animation:momoBounce .55s ease-in-out}
  @keyframes momoPortal{0%{transform:scale(.1) rotateX(45deg);opacity:0}25%{opacity:1}65%{transform:scale(1.2) rotateX(0deg);opacity:.8}100%{transform:scale(.85);opacity:0}}
  @keyframes momoRise{0%{transform:translateY(12px) scale(.6);opacity:0}100%{transform:translateY(0) scale(1);opacity:1}}
  @keyframes momoBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px) rotate(-2deg)}}
  #mz-assistant-hide{position:absolute;z-index:3;inset-inline-end:-5px;top:-10px;width:26px;height:26px;display:grid;place-items:center;border:1px solid #668781;border-radius:50%;background:#09272d;color:#e8c779;cursor:pointer;font:600 18px/1 Arial}
  #mz-assistant-restore{min-width:44px;min-height:44px;padding:4px 8px;border:1px solid #d9ac4c;border-radius:999px;background:#09272d;color:#e8c779;font-weight:750;cursor:pointer}
  #mz-assistant [hidden]{display:none!important}
  #mz-assistant[data-compact=true] #mz-assistant-launcher{width:62px}
  #mz-assistant[data-compact=true] #mz-assistant-toggle{width:60px!important}
  #mz-assistant[data-compact=true] .momo-sprite{width:54px!important;height:86.625px!important}
  #mz-assistant[data-compact=true] .momo-ring{width:48px;bottom:18px}
  #mz-assistant[data-compact=true] #mz-assistant-hide{inset-inline-end:-4px;top:-10px}
  #mz-assistant-panel{position:fixed;inset-inline-start:auto;inset-inline-end:calc(12px + env(safe-area-inset-right));inset-block-end:calc(76px + env(safe-area-inset-bottom));width:min(348px,calc(100vw - 24px));height:min(480px,calc(100dvh - 100px));max-height:calc(100dvh - 100px);border-radius:16px}
  #mz-assistant[dir=rtl] #mz-assistant-panel{inset-inline-end:calc(12px + env(safe-area-inset-left))}
  #mz-assistant-invite{inset-block-end:calc(100% + 8px);width:min(268px,calc(100vw - 28px))}
  .mz-assistant-provider-row{display:grid;gap:4px;padding:7px 0;border-bottom:1px solid #66878155}
  .mz-assistant-provider-row:last-child{border-bottom:0}
  #mz-assistant .mz-assistant-book{display:inline-flex;justify-content:center;align-items:center;width:fit-content;min-height:38px;padding:6px 10px;background:#e8c779;color:#09272d;border-radius:8px;text-decoration:none;font-weight:750}
  @media(max-width:900px){#mz-assistant{inset-inline-end:calc(8px + env(safe-area-inset-right));inset-block-end:calc(76px + env(safe-area-inset-bottom))}#mz-assistant[dir=rtl]{inset-inline-end:calc(8px + env(safe-area-inset-left))}#mz-assistant-panel{inset-inline:10px;width:auto;inset-block-end:calc(76px + env(safe-area-inset-bottom));height:min(62dvh,480px);max-height:calc(100dvh - 100px)}#mz-assistant-launcher{width:72px}#mz-assistant-toggle{width:68px!important}#mz-assistant-toggle .momo-sprite{width:68px;height:109.083px}#mz-assistant-launcher .momo-ring{width:60px}#mz-assistant-hide{top:-8px;inset-inline-end:-5px}}
  #mz-momo-greeting{position:absolute;inset-inline-end:0;inset-block-end:calc(100% + 6px);width:max-content;max-width:min(205px,calc(100vw - 28px));padding:7px 10px;border:1px solid #d9ac4c;border-radius:12px;background:#09272d;color:#f0f5f3;font:600 12px/1.4 Arial,sans-serif;box-shadow:0 3px 12px #0004;pointer-events:none}
  @media(max-width:900px){#mz-momo-greeting{max-width:155px;font-size:11px;padding:5px 8px}}
  /* Keep ISAK alive through small, alternating gestures rather than a nonstop bounce. */
  #mz-assistant-toggle .momo-sprite{animation:momoIdle 5s ease-in-out infinite}
  @keyframes momoIdle{0%,100%{transform:translateY(0) rotate(0deg) scale(1)}40%{transform:translateY(-1px) rotate(-.8deg) scale(1.012)}70%{transform:translateY(0) rotate(.6deg) scale(1.003)}}
  #mz-assistant.momo-gesture .momo-sprite{animation:momoBounce .9s ease-in-out}
  #mz-assistant.momo-paused .momo-sprite{animation-play-state:paused}
  #mz-assistant #mz-assistant-panel{color:#edf5f1;background:linear-gradient(155deg,#102f32,#092326);border:1px solid #caa75b88;border-radius:22px;box-shadow:0 18px 65px #0008;overflow:hidden;width:min(372px,calc(100vw - 24px));height:min(530px,calc(100dvh - 102px));max-height:calc(100dvh - 102px);z-index:1002}
  #mz-assistant #mz-assistant-panel .momo-chat-header{position:relative!important;inset:auto!important;width:100%!important;min-height:78px;flex:none;display:flex!important;align-items:center;gap:11px;padding:10px 14px!important;background:linear-gradient(115deg,#194e4f,#103539)!important;border:0!important;border-bottom:1px solid #d9ac4c55!important;box-shadow:none!important;backdrop-filter:none!important;z-index:1!important}
  #mz-assistant .momo-chat-portrait{flex:none;display:block;width:46px;height:58px;overflow:hidden;border-radius:12px;border:1px solid #e8c77966;background:#123236;position:relative}
  #mz-assistant .momo-chat-portrait::before{content:'';display:block;position:absolute;inset:0;background:url('/assets/brand/momo-workout.avif') no-repeat 100% 0%;background-size:1000% 100%}
  #mz-assistant .momo-chat-identity{flex:1;min-width:0;display:grid;gap:3px;text-align:start}
  #mz-assistant .momo-chat-identity strong{font-size:20px;line-height:1.2;letter-spacing:.2px;color:#f5d48a}
  #mz-assistant .momo-chat-identity small{font-size:11px;font-weight:500;color:#c5dfd6;line-height:1.35}
  #mz-assistant #mz-assistant-close{width:44px;height:44px;flex:none;border:1px solid #89af9d55;border-radius:50%;background:#0a2a2c88;color:#f5d48a;font-size:24px;line-height:1;display:grid;place-items:center;padding:0}
  #mz-assistant #mz-assistant-note{background:transparent;border:0;border-top:1px solid #87a59d26;padding:6px 14px 10px;color:#c2d2cc;font-size:10px;line-height:1.5;flex:none}
  #mz-assistant #mz-assistant-messages{min-height:0;padding:16px 14px;gap:12px;overscroll-behavior:contain;text-align:start;scrollbar-width:thin}
  #mz-assistant #mz-assistant-messages p{font-size:13px;line-height:1.65;padding:12px 14px;border-radius:16px;max-width:92%;box-shadow:none;text-align:start}
  #mz-assistant #mz-assistant-messages .mz-assistant-bot{background:#1a4143;border:1px solid #7da69b35;border-start-start-radius:4px;color:#eef7f2}
  #mz-assistant #mz-assistant-messages .mz-assistant-user{background:#e8c779;border-end-end-radius:4px;color:#102f32;font-weight:550}
  #mz-assistant .momo-onboard-form{display:grid;gap:8px;margin-block:10px}
  #mz-assistant .momo-onboard-form label{display:grid;gap:4px;min-width:0}
  #mz-assistant .momo-onboard-form input:not([type=checkbox]){width:100%;min-width:0;padding:7px;color:inherit;background:transparent;border:1px solid #7da69b;border-radius:6px;font:inherit;box-sizing:border-box}
  #mz-assistant .momo-quick-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:2px;flex:none}
  #mz-assistant .momo-quick-actions button{min-height:44px;padding:8px 10px;border-radius:11px;background:#102c30;border:1px solid #d9ac4c77;color:#f5d48a;font-weight:650;text-align:start;font-size:12px;cursor:pointer;white-space:normal;line-height:1.35}
  #mz-assistant .momo-quick-actions button:hover,#mz-assistant .momo-quick-actions button:focus-visible{background:#254b47;outline:2px solid #d9ac4c}
  #mz-assistant #mz-assistant-form{flex:none;align-items:center;gap:8px;padding:10px 14px 8px;border:0;background:#102f32}
  #mz-assistant #mz-assistant-input{background:#092326;border:1px solid #658f83;color:#fff;min-height:48px;border-radius:15px;padding:12px 13px;font-size:16px;line-height:1.4;min-width:0}
  #mz-assistant #mz-assistant-send{min-width:60px;min-height:46px;padding:0 9px;flex:none;display:grid;place-items:center;background:#e8c779;color:#09272d;border-radius:14px;box-shadow:0 3px 9px #0003}
  #mz-assistant #mz-assistant-messages .mz-assistant-suggestions{background:#102d31;border:1px solid #d9ac4c55;border-radius:15px;padding:12px;max-width:100%;width:100%}
  #mz-assistant .mz-assistant-provider-row{gap:7px;padding:10px 0}
  #mz-assistant .mz-assistant-provider{font-size:14px;font-weight:700;text-decoration:none}
  #mz-assistant .mz-assistant-book{min-height:44px;width:100%;border-radius:10px;font-size:12px}
  @media(max-width:900px){#mz-assistant #mz-assistant-panel{inset-inline:10px;width:auto;height:min(510px,calc(100dvh - 110px));max-height:calc(100dvh - 110px)}}
  @media(prefers-reduced-motion:reduce){#mz-assistant *{animation:none!important;transition:none!important}}
  `;
  style.textContent += `
  #mz-assistant #mz-assistant-panel{inset-inline-start:auto!important;inset-inline-end:12px!important;inset-block-end:calc(16px + env(safe-area-inset-bottom))!important;width:min(360px,calc(100vw - 24px))!important;height:min(520px,calc(100dvh - 36px))!important;max-height:calc(100dvh - 36px)!important;background:#fff;color:#183c39;border:1px solid #e6e9e6;box-shadow:0 12px 42px #102c3030;border-radius:20px;overflow:visible}
  #mz-assistant #mz-assistant-panel .momo-chat-header{background:#fff!important;border-bottom:1px solid #e9eeea!important;border-radius:20px 20px 0 0;min-height:74px;padding:8px 14px!important}
  #mz-assistant .momo-chat-portrait{width:56px;height:76px;border:0;background:transparent;border-radius:0;overflow:visible;margin-block-start:-16px;transform-origin:50% 95%;animation:momoHeaderIdle 3.8s ease-in-out infinite}
  /* One transparent atlas for every page and both surfaces; no legacy character. */
  #mz-assistant #mz-assistant-launcher{width:100px}
  #mz-assistant #mz-assistant-toggle{width:100px!important}
  #mz-assistant #mz-assistant-toggle .momo-sprite,
  #mz-assistant .momo-chat-portrait::before{
    background-image:url('/assets/brand/momo-workout.avif');
    background-size:1000% 100%;background-position:var(--momo-position,77.7777778%) 0%;
    background-repeat:no-repeat
  }
  #mz-assistant #mz-assistant-toggle .momo-sprite{width:100px;height:100px;animation:momoWorkoutIdle 3s ease-in-out infinite}
  #mz-assistant .momo-chat-portrait{width:78px;height:78px;margin-block-start:0;animation:momoWorkoutIdle 3s ease-in-out infinite}
  #mz-assistant .momo-chat-portrait::before{inset:0}
  #mz-assistant[data-compact=true] #mz-assistant-toggle .momo-sprite{width:72px!important;height:72px!important}
  #mz-assistant[data-compact=true] #mz-assistant-toggle{width:72px!important}
  #mz-assistant[data-compact=true] #mz-assistant-launcher{width:72px}
  @media(max-width:480px){#mz-assistant #mz-assistant-launcher{width:88px}#mz-assistant #mz-assistant-toggle{width:88px!important}#mz-assistant #mz-assistant-toggle .momo-sprite{width:88px;height:88px}}
  #mz-assistant.momo-paused .momo-sprite,#mz-assistant.momo-paused .momo-chat-portrait{animation-play-state:paused}
  #mz-assistant[data-pose=invite] .momo-sprite,#mz-assistant[data-pose=invite] .momo-chat-portrait{animation:momoBeckon 2s ease-in-out infinite}
  #mz-assistant.momo-greeting-glow .momo-ring{animation:momoPortal 1.3s ease-out both}
  /* ISAK performs one 60-second mixed warm-up, then an inviting pose. */
  #mz-assistant #mz-assistant-toggle .momo-sprite,#mz-assistant .momo-chat-portrait{animation:none!important}
  #mz-assistant[data-pose=invite]:not(.momo-paused) #mz-assistant-toggle .momo-sprite{animation:isakWelcome 8s ease-in-out infinite!important}
  @keyframes isakWelcome{0%,75%,100%{transform:translateY(0) rotate(0)}82%{transform:translateY(-2px) rotate(-3deg)}90%{transform:translateY(-1px) rotate(2deg)}}
  body:has(dialog[open]) #mz-assistant{visibility:hidden!important;pointer-events:none!important}
  @keyframes momoWorkoutIdle{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.2px) scale(1.015)}}
  @keyframes momoBeckon{0%,100%{transform:translateY(0) rotate(0deg)}50%{transform:translateY(-2px) rotate(-4deg) scale(1.04)}}
  @media(prefers-reduced-motion:reduce){#mz-assistant .momo-chat-portrait,#mz-assistant #mz-assistant-toggle .momo-sprite,#mz-assistant[data-pose=invite]:not(.momo-paused) #mz-assistant-toggle .momo-sprite{animation:none!important}}
  #mz-assistant .momo-chat-identity strong{color:#163d38}#mz-assistant .momo-chat-identity small{color:#52716b}
  #mz-assistant #mz-assistant-close{background:#f4f6f3;color:#183c39;border:0}
  #mz-assistant #mz-assistant-note{color:#667a73;border-top:1px solid #e9eeea;border-radius:0 0 20px 20px}
  #mz-assistant #mz-assistant-messages .mz-assistant-bot{background:#f2f5f1;color:#183c39;border:1px solid #e9eeea}
  #mz-assistant #mz-assistant-messages .mz-assistant-suggestions{background:#fff;color:#183c39;border:1px solid #e5e9e5}
  #mz-assistant .mz-assistant-providers-title,#mz-assistant .mz-assistant-provider{color:#183c39}
  #mz-assistant .momo-quick-actions button{background:#fff;color:#183c39;border:1px solid #d8e2dc}
  #mz-assistant .momo-quick-actions button:hover,#mz-assistant .momo-quick-actions button:focus-visible{background:#f2f5f1}
  #mz-assistant #mz-assistant-form{background:#fff;border-top:1px solid #edf0ed}
  #mz-assistant #mz-assistant-input{background:#f7f9f7;color:#183c39;border:1px solid #d8e2dc}
  @media(max-width:480px){#mz-assistant #mz-assistant-panel{height:min(465px,calc(100dvh - 40px))!important;width:min(340px,calc(100vw - 24px))!important}}
  /* Crisp 3D render; the original atlas is the network/decoder fallback. */
  #mz-assistant.isak-avatar-ready #mz-assistant-toggle .momo-sprite,
  #mz-assistant.isak-avatar-ready .momo-chat-portrait::before{
    background-image:url('/assets/brand/isak-3d-portrait.webp');
    background-size:contain;background-position:center;background-repeat:no-repeat
  }
  @media(prefers-reduced-motion:no-preference){
    #mz-assistant[data-momo-mode=workout].isak-motion-ready:not(.momo-paused):not([data-pose=invite]) #mz-assistant-toggle .momo-sprite{
      background-image:url('/assets/brand/isak-3d-stretch.webp');
      background-size:contain;background-position:center;background-repeat:no-repeat
    }
  }
  @media(prefers-reduced-motion:reduce){#mz-assistant .momo-chat-portrait{animation:none!important}}
`;
  document.head.append(style);
  const COPY = {
    en: {
      panel: 'ISAK',
      close: 'Close help',
      note: 'Ask about coaches, bookings, or joining. AI answers may be mistaken. Don’t share passwords or sensitive details.',
      input: 'Your message',
      placeholder: 'Type your question…',
      send: 'Send',
      toggle: 'ISAK',
      greeting: 'Hi! I’m ISAK, your AI sports assistant. What would you like to achieve? I can find a coach, pacer or recovery specialist and help you request a session.',
      limit: 'The assistant has reached today’s usage limit. You can still browse the help pages.',
      rateLimited: 'ISAK is receiving a lot of questions right now. Please wait a moment and try again.',
      unavailable: 'The assistant is unavailable right now. Please try again shortly.',
      answerFailed: 'I couldn’t prepare an answer. Please try again.',
      directoryIntro: 'Here are real, approved MZ Active profiles you can open now.',
      directoryEmpty: 'No approved profiles are available right now. You can still browse the coach directory.',
      inviteTitle: 'Need a hand finding someone?',
      inviteBody: 'ISAK can help you refine your search using real approved profiles.',
      inviteAccept: 'Ask ISAK',
      inviteDismiss: 'Not now',
      inviteGreeting: 'Hi! What kind of coach, sport or service are you looking for? I can suggest real approved profiles and help you adjust your search. Use Edit Search or Reset Filters above to try again.',
      suggestionsTitle: 'Real approved profiles',
      noProviders: 'No approved providers are available right now. I can help you explore the other options on the site.',
      noExact: 'I could not find an exact match among the approved profiles. Try a different sport or city, or adjust the search above.',
      showAll: 'Show all approved providers',
      broaden: 'Broaden search',
    },
    ar: {
      panel: 'ISAK',
      close: 'إغلاق المساعدة',
      note: 'اسأل عن المدربين أو الحجوزات أو الانضمام. قد تكون إجابات الذكاء الاصطناعي غير دقيقة. لا تشارك كلمات المرور أو البيانات الحساسة.',
      input: 'رسالتك',
      placeholder: 'اكتب سؤالك…',
      send: 'إرسال',
      toggle: 'ISAK',
      greeting: 'مرحباً! أنا ISAK، مساعدك الرياضي بالذكاء الاصطناعي. ما هدفك؟ يمكنني مساعدتك في اختيار مدرب أو مرافق جري أو أخصائي تعافٍ وإرسال طلب حجز.',
      limit: 'وصل المساعد إلى حد الاستخدام اليومي. لا يزال يمكنك تصفح صفحات المساعدة.',
      rateLimited: 'يتلقى ISAK عددا كبيرا من الأسئلة الآن. يُرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
      unavailable: 'المساعد غير متاح حالياً. يُرجى المحاولة بعد قليل.',
      answerFailed: 'لم أتمكن من تجهيز إجابة. يُرجى المحاولة مرة أخرى.',
      directoryIntro: 'إليك ملفات معتمدة حقيقية في MZ Active يمكنك فتحها الآن.',
      directoryEmpty: 'لا توجد ملفات معتمدة حالياً. لا يزال يمكنك تصفح دليل المدربين.',
      inviteTitle: 'هل تحتاج مساعدة في البحث؟',
      inviteBody: 'يمكن لISAK مساعدتك في تحسين بحثك باستخدام ملفات معتمدة حقيقية.',
      inviteAccept: 'اسأل ISAK',
      inviteDismiss: 'ليس الآن',
      inviteGreeting: 'مرحباً! ما نوع المدرب أو الرياضة أو الخدمة التي تبحث عنها؟ يمكنني اقتراح ملفات معتمدة حقيقية ومساعدتك في تعديل البحث. استخدم زر تعديل البحث أو إعادة ضبط عوامل التصفية أعلاه للمحاولة مرة أخرى.',
      suggestionsTitle: 'ملفات معتمدة حقيقية',
      noProviders: 'لا يوجد مقدمون معتمدون حالياً. يمكنني مساعدتك في استكشاف الخيارات الأخرى في الموقع.',
      noExact: 'لم أجد تطابقاً مباشراً بين الملفات المعتمدة. جرّب رياضة أو مدينة أخرى، أو عدّل البحث أعلاه.',
      showAll: 'عرض كل الملفات المعتمدة',
      broaden: 'توسيع البحث',
    },
  };
  const operationsCopy = {
    onboarding: ['Coach profile help', 'المساعدة في ملف المدرب'],
    profileHelp: ['Complete my profile', 'أكمل ملفي'],
    athleteProfile: ['Open athlete profile', 'افتح الملف الرياضي'],
    reviewProfile: ['Review profile changes', 'راجع تغييرات الملف'],
    confirmProfile: ['Confirm and save profile changes', 'أكّد حفظ تغييرات الملف'],
    savedProfile: ['Your profile changes were saved.', 'حُفظت تغييرات ملفك.'],
    generateBio: ['Write my biography from my profile facts', 'صُغ نبذتي من معلومات ملفي'],
    profileFacts: ['Fill in any missing details you want ISAK to save. Separate list items with commas. ISAK can draft your biography from your specialties, city, experience and services.',
      'أدخل البيانات الناقصة التي تريد حفظها، وافصل عناصر القوائم بفواصل. يمكن لISAK صياغة نبذتك من تخصصاتك ومدينتك وخبرتك وخدماتك.'],
    selectPhoto: ['Choose a profile photo', 'اختر صورة للملف'],
    confirmPhoto: ['Confirm and save photo', 'أكّد حفظ الصورة'],
    savedPhoto: ['Your profile photo was saved.', 'حُفظت صورة ملفك.'],
    bookingHelp: ['How booking works', 'كيف يعمل الحجز؟'],
    faqHelp: ['Reset a password', 'إعادة تعيين كلمة المرور'],
    coachSignIn: ['Sign in to check your profile.', 'سجّل الدخول للتحقق من ملفك.'],
    coachUnavailable: ['Open your own coach or bodybuilding coach account to continue.', 'تابع باستخدام حسابك الشخصي كمدرب أو مدرب كمال أجسام.'],
    checkFailed: ['ISAK could not complete this action. Please try again.', 'تعذّر على ISAK إكمال الإجراء. حاول مرة أخرى.'],
    checking: ['Checking your coach profile…', 'جارٍ التحقق من ملف المدرب…'],
    missing: ['Required to complete your profile', 'البيانات المطلوبة لإكمال الملف'],
    recommended: ['Recommended additions', 'إضافات موصى بها'],
    complete: ['Your required profile fields are complete.', 'جميع الحقول المطلوبة في ملفك مكتملة.'],
    editProfile: ['Open profile editor', 'افتح محرّر الملف'],
    reviewBio: ['Review this draft', 'راجع هذه المسودة'],
    preparedBio: ['ISAK prepared your biography', 'أعدّ ISAK نبذتك المهنية'],
    bioInterview: ['ISAK will write your bio. Answer three short questions.', 'سيصوغ ISAK نبذتك. أجب عن ثلاثة أسئلة قصيرة.'],
    bioSport: ['What kind of coaching do you offer?', 'ما نوع التدريب الذي تقدّمه؟'],
    bioAudience: ['Who do you usually train?', 'مَن الأشخاص الذين تدرّبهم عادة؟'],
    bioApproach: ['What do you focus on in your coaching?', 'على ماذا تركّز في أسلوبك التدريبي؟'],
    bioNext: ['Next question', 'السؤال التالي'],
    bioWrite: ['Write my bio', 'صُغ نبذتي'],
    bioRevise: ['Edit my answers', 'عدّل إجاباتي'],
    confirmPrepared: ['Confirm and save biography', 'أكّد حفظ النبذة'],
    autoPublishOn: ['Allow ISAK to publish my eligible profile', 'اسمح لISAK بنشر ملفي عند استيفاء الشروط'],
    autoPublishOff: ['Turn off ISAK automatic publishing', 'أوقف النشر التلقائي عبر ISAK'],
    autoPublishSaved: ['Automatic publishing preference saved.', 'حُفظ تفضيل النشر التلقائي.'],
    staleBio: ['This draft expired or the profile changed. Generate a new draft before saving.', 'انتهت صلاحية المسودة أو تغيّر الملف. أنشئ مسودة جديدة قبل الحفظ.'],
    reminderOn: ['Turn on ISAK reminder emails', 'فعّل تذكيرات ISAK عبر البريد'],
    reminderOff: ['Turn off ISAK reminder emails', 'أوقف تذكيرات ISAK عبر البريد'],
    emailOff: ['Account email notifications are turned off.', 'إشعارات الحساب عبر البريد الإلكتروني متوقفة.'],
    reminderSaved: ['Reminder preference saved.', 'حُفظ تفضيل التذكيرات.'],
  };
  for (const [key, [en, ar]] of Object.entries(operationsCopy)) {
    COPY.en[key] = en;
    COPY.ar[key] = ar;
  }
  const path = location.pathname.toLowerCase();
  const query = new URLSearchParams(location.search);
  const category = /pacer/.test(path) ? 'pacer' : /community|challenge|club|activity/.test(path) ? 'community' : /run-iq|runiq/.test(path) ? 'run' : /recovery|physio|nutrition|massage/.test(path+' '+(query.get('type')||'')) ? 'recovery' : /coach|provider/.test(path) ? 'coach' : 'home';
  const contextCopy = {
    pacer:{en:['Come run with us! Find the perfect pacer for your race.','Did you find your pacer? Tell me your distance and target pace and I’ll help you choose.','Come run with us! Find your perfect pacer.'],ar:['هيا لنركض معاً! اكتشف مرافقي السباقات واختر من يساعدك على تحقيق هدفك.','هل وجدت مرافقك؟ أخبرني بالمسافة والوتيرة المستهدفة وسأساعدك في الاختيار.','هيا لنركض معاً! اختر مرافقك المثالي.']},
    coach:{en:['Let’s find the right coach for your goal. What would you like to improve?','Did you find a coach? Tell me your sport and goal and I’ll help you narrow the choices.','Let me help you find your coach!'],ar:['دعنا نجد المدرب المناسب لهدفك. ما الذي تود تطويره؟','هل وجدت مدربك؟ أخبرني برياضتك وهدفك وسأساعدك في الاختيار.','دعني أساعدك في اختيار مدربك!']},
    recovery:{en:['Train hard, recover well! What recovery support are you looking for?','Did you find the right specialist? I can help narrow your search.','Need recovery support?'],ar:['تدرّب بقوة وتعافَ جيداً! ما نوع الدعم الذي تحتاج إليه؟','هل وجدت الأخصائي المناسب؟ يمكنني مساعدتك في الاختيار.','هل تحتاج إلى دعم في التعافي؟']},
    community:{en:['Sports are better together! Explore the MZActive community and connect with fellow athletes.','Have you explored the community yet? I can help you find how to join.','Join our sports community!'],ar:['الرياضة أجمل مع الآخرين! اكتشف مجتمع MZActive وتواصل مع الرياضيين.','هل اكتشفت المجتمع؟ يمكنني مساعدتك في الانضمام.','انضم إلى مجتمعنا الرياضي!']},
    run:{en:['Let’s work on your running goal together.','Want help finding your next step in running?','Ready to run smarter?'],ar:['دعنا نعمل معاً على هدفك في الجري.','هل تريد المساعدة في تحديد خطوتك التالية؟','هل أنت مستعد للجري بذكاء؟']},
    home:{en:['Hi! I’m ISAK. Let’s find the right sports support for you.','Did you find what you need? I can help you take the next step.','Need a hand? I can help!'],ar:['مرحباً! أنا ISAK. دعنا نجد الدعم الرياضي المناسب لك.','هل وجدت ما تحتاج إليه؟ يمكنني مساعدتك في الخطوة التالية.','هل تحتاج إلى المساعدة؟']}
  };
  for(const language of ['en','ar']){
    COPY[language].greeting=contextCopy[category][language][0];
    COPY[language].contextFollow=contextCopy[category][language][1];
  }
  const lang = () => document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const t = key => COPY[lang()][key];
  const root = document.createElement('div');
  root.id = 'mz-assistant';
  root.innerHTML = `<section id="mz-assistant-panel" aria-label="${COPY.en.panel}" data-en-aria-label="${COPY.en.panel}" data-ar-aria-label="${COPY.ar.panel}" hidden>
    <div class="momo-chat-header"><span class="momo-chat-portrait" aria-hidden="true"></span><div class="momo-chat-identity"><strong id="momo-chat-name">ISAK</strong><small id="momo-chat-subtitle"></small></div><button id="mz-assistant-close" type="button" aria-label="${COPY.en.close}" data-en-aria-label="${COPY.en.close}" data-ar-aria-label="${COPY.ar.close}">×</button></div>
    
    <div id="mz-assistant-messages" role="log" aria-live="polite"></div>
    <form id="mz-assistant-form"><textarea id="mz-assistant-input" maxlength="1000" rows="1" aria-label="${COPY.en.input}" data-en-aria-label="${COPY.en.input}" data-ar-aria-label="${COPY.ar.input}" placeholder="${COPY.en.placeholder}" data-en-placeholder="${COPY.en.placeholder}" data-ar-placeholder="${COPY.ar.placeholder}" required></textarea><button id="mz-assistant-send" type="submit" data-en="${COPY.en.send}" data-ar="${COPY.ar.send}">${COPY.en.send}</button></form>
    <p id="mz-assistant-note" data-en="${COPY.en.note}" data-ar="${COPY.ar.note}">${COPY.en.note}</p>
  </section><div id="mz-assistant-invite" role="status" aria-live="polite" hidden><strong data-en="Need a hand finding someone?" data-ar="هل تحتاج مساعدة في البحث؟">Need a hand finding someone?</strong><p data-en="ISAK can help you refine your search using real approved profiles." data-ar="يمكن لISAK مساعدتك في تحسين بحثك باستخدام ملفات معتمدة حقيقية.">ISAK can help you refine your search using real approved profiles.</p><div id="mz-assistant-invite-actions"><button id="mz-assistant-invite-accept" type="button" data-en="Ask ISAK" data-ar="اسأل ISAK">Ask ISAK</button><button id="mz-assistant-invite-dismiss" type="button" data-en="Not now" data-ar="ليس الآن">Not now</button></div></div><button id="mz-assistant-toggle" type="button" aria-expanded="false" aria-label="${COPY.en.toggle}"><span class="momo-icon" aria-hidden="true">✦</span><span class="momo-label" data-en="${COPY.en.toggle}" data-ar="${COPY.ar.toggle}">${COPY.en.toggle}</span></button>`;
  document.body.append(root);
  const panel = root.querySelector('#mz-assistant-panel');
  const toggle = root.querySelector('#mz-assistant-toggle');
  const label = toggle.querySelector('.momo-label');
  const launcher = document.createElement('div');
  launcher.id = 'mz-assistant-launcher';
  const ring = document.createElement('span');ring.className='momo-ring';ring.setAttribute('aria-hidden','true');
  const sprite = document.createElement('span');sprite.className='momo-sprite';sprite.setAttribute('aria-hidden','true');toggle.prepend(sprite);
  const hide = document.createElement('button');hide.id='mz-assistant-hide';hide.type='button';hide.textContent='×';
  const restore = document.createElement('button');restore.id='mz-assistant-restore';restore.type='button';restore.hidden=true;
  const greetingBubble=document.createElement('span');greetingBubble.id='mz-momo-greeting';greetingBubble.hidden=true;greetingBubble.setAttribute('aria-hidden','true');
  launcher.append(ring,toggle,hide,greetingBubble);root.append(launcher,restore);
  const VISIBILITY_KEY='mzactive-momo-hidden';
  const WELCOME_KEY='mzactive-momo-welcomed-'+category;
  const GREETING_DELAY=8000;
  let greetingTimer=0,greetingEnd=0,greeted=false;
  try{greeted=sessionStorage.getItem(WELCOME_KEY)==='1'}catch{}
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let mascotHidden=false,gestureTimer=0,gestureEnd=0,entranceTimer=0,poseIndex=0;
  try { mascotHidden=localStorage.getItem(VISIBILITY_KEY)==='1'; } catch {}
  function mascotCopy(){
    const ar=lang()==='ar';
    root.querySelector('#momo-chat-name').textContent=ar?'ISAK':'ISAK';
    root.querySelector('#momo-chat-subtitle').textContent=ar?'مساعدك الرياضي الذكي':'Your sports concierge · AI';
    greetingBubble.textContent=contextCopy[category][lang()][2];
    hide.setAttribute('aria-label',ar?'إخفاء ISAK':'Hide ISAK');hide.title=ar?'إخفاء ISAK':'Hide ISAK';
    restore.textContent=ar?'ISAK':'ISAK';restore.setAttribute('aria-label',ar?'إظهار ISAK':'Show ISAK');
    toggle.setAttribute('aria-label',ar?'تحدث مع ISAK':'Chat with ISAK');
  }
  function stopGreeting(){clearTimeout(greetingTimer);clearTimeout(greetingEnd);greetingBubble.hidden=true;}
  // One uninterrupted timeline, shared by the launcher and chat portrait.
  const sportsAtlas=new Image();
  sportsAtlas.src='/assets/brand/momo-workout.avif';
  const HOME_WORKOUT=[
    {name:'side-stretch-right',duration:8000,frame:0},
    {name:'side-stretch-left',duration:8000,frame:1},
    {name:'deep-squat-mobility',duration:9000,frame:2},
    {name:'plank',duration:8000,frame:3},
    {name:'push-up-hold',duration:8000,frame:4},
    {name:'overhead-reach',duration:9000,frame:5},
    {name:'squat-hold',duration:10000,frame:6}
  ];
  const INVITATION=[{name:'invite',duration:3000,frame:9}];
  const isLanding=path==='/'||path==='/index.html';
  const activePoses=isLanding?HOME_WORKOUT:INVITATION;
  root.dataset.momoMode=isLanding?'workout':'invitation';
  const isakPortrait = new Image();
  isakPortrait.onload = () => root.classList.add('isak-avatar-ready');
  isakPortrait.src = '/assets/brand/isak-3d-portrait.webp';
  let isakStretch;
  function loadIsakStretch(){
    if(!isLanding || motion.matches || isakStretch || document.hidden)return;
    isakStretch=new Image();
    isakStretch.onload=()=>root.classList.add('isak-motion-ready');
    isakStretch.src='/assets/brand/isak-3d-stretch.webp';
  }
  loadIsakStretch();
  function showFrame(name,frame){
    root.dataset.pose=name;
    root.dataset.momoFrame=String(frame);
    root.style.setProperty('--momo-position',(frame*100/9)+'%');
  }
  function stopGesture(){
    clearTimeout(gestureTimer);gestureTimer=0;
    clearTimeout(gestureEnd);clearTimeout(entranceTimer);
    root.classList.remove('momo-enter','momo-gesture','momo-greeting-glow');
    poseIndex=activePoses.length;
    showFrame('invite',9);
  }
  function scheduleGesture(){
    if(gestureTimer||mascotHidden||document.hidden)return;
    if(motion.matches){showFrame('invite',9);return;}
    if(poseIndex>=activePoses.length){showFrame('invite',9);return;}
    const pose=activePoses[poseIndex++];
    showFrame(pose.name,pose.frame);
    gestureTimer=setTimeout(()=>{gestureTimer=0;scheduleGesture()},pose.duration);
  }
  showFrame('invite',9);
  function refreshMascot(){
    launcher.hidden=mascotHidden||!panel.hidden;
    restore.hidden=!mascotHidden||!panel.hidden;
    if(mascotHidden){stopGesture();stopGreeting()}else{scheduleGesture();if(panel.hidden)scheduleGreeting();else stopGreeting()}
    mascotCopy();
  }
  function setMascotHidden(value){
    mascotHidden=value;try{localStorage.setItem(VISIBILITY_KEY,value?'1':'0')}catch{}
    if(value){invite.hidden=true;setOpen(false)}
    refreshMascot();
  }
  hide.addEventListener('click',()=>{setMascotHidden(true);restore.focus()});
  restore.addEventListener('click',()=>{setMascotHidden(false);toggle.focus()});
  function compactIfNeeded(){
    if(mascotHidden||!panel.hidden)return;
    // Only shrink near actionable page controls; the launcher never opens itself.
    const b=root.getBoundingClientRect(),w=window.innerWidth;
    const x=root.dir==='rtl'?Math.max(1,b.left+18):Math.min(w-1,b.right-18);
    const ys=[b.bottom-22,b.bottom-54,b.bottom-86].filter(y=>y>0);
    const overlaps=ys.some(y=>document.elementsFromPoint(x,y).some(e=>!root.contains(e)&&e.closest('a,button,input,select,textarea,[role=button]')));
    root.dataset.compact=String(overlaps||window.innerHeight<420);
  }
  let layoutQueued=false;
  function queueCompact(){if(layoutQueued)return;layoutQueued=true;requestAnimationFrame(()=>{layoutQueued=false;compactIfNeeded()})}
  window.addEventListener('resize',queueCompact,{passive:true});window.addEventListener('scroll',queueCompact,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){root.classList.add('momo-paused');stopGesture();stopGreeting()}else{root.classList.remove('momo-paused');loadIsakStretch();scheduleGesture();scheduleGreeting()}});
  motion.addEventListener?.('change',()=>{stopGesture();loadIsakStretch();scheduleGesture()});

  const close = root.querySelector('#mz-assistant-close');
  const note = root.querySelector('#mz-assistant-note');
  const form = root.querySelector('#mz-assistant-form');
  const input = root.querySelector('#mz-assistant-input');
  const send = root.querySelector('#mz-assistant-send');
  const messages = root.querySelector('#mz-assistant-messages');
  const invite = root.querySelector('#mz-assistant-invite');
  const inviteAccept = root.querySelector('#mz-assistant-invite-accept');
  const inviteDismiss = root.querySelector('#mz-assistant-invite-dismiss');
  const INVITE_KEY = 'mzactive-momo-invite-shown';
  let providerData = [];
  let chatHistory = [];
  let nextTopic = '';
  function setInviteCopy() {
    const current = lang();
    invite.querySelector('strong').textContent = COPY[current].inviteTitle;
    invite.querySelector('p').textContent = COPY[current].inviteBody;
    inviteAccept.textContent = COPY[current].inviteAccept;
    inviteDismiss.textContent = COPY[current].inviteDismiss;
  }
  function applyCopy() {
    const current = lang();
    setInviteCopy();
    panel.setAttribute('aria-label', COPY[current].panel);
    close.setAttribute('aria-label', COPY[current].close);
    note.textContent = COPY[current].note;
    input.setAttribute('aria-label', COPY[current].input);
    input.setAttribute('placeholder', COPY[current].placeholder);
    send.textContent = send.disabled ? '…' : COPY[current].send;
    label.textContent = COPY[current].toggle;
    mascotCopy();
    messages.querySelectorAll('a[data-en][data-ar],span[data-en][data-ar]:not([data-momo-key])').forEach(a=>a.textContent=lang()==='ar'?a.dataset.ar:a.dataset.en);
    messages.querySelectorAll('[data-momo-key]').forEach(item => {
      item.textContent = COPY[current][item.dataset.momoKey];
    });
  }
  function updateDirection() {
    root.dir = document.documentElement.dir || 'ltr';
    applyCopy();
  }
  updateDirection();
  new MutationObserver(updateDirection).observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'lang'] });
  document.addEventListener('mzactive:language-change', applyCopy);
  function addMessage(role, content, key) {
    const item = document.createElement('p');
    item.className = role === 'user' ? 'mz-assistant-user' : 'mz-assistant-bot';
    if (key) {
      item.dataset.momoKey = key;
      item.dataset.en = COPY.en[key];
      item.dataset.ar = COPY.ar[key];
      item.textContent = COPY[lang()][key];
    } else {
      item.textContent = content;
    }
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
  }
  function validProviders(list) {
    return (Array.isArray(list) ? list : []).filter(item => item
      && /^[A-Za-z0-9_-]+$/.test(String(item.id || ''))
      && typeof item.display_name === 'string'
      && item.display_name.trim());
  }
  function appendProviderLinks(list, limit = 5) {
    const providers = validProviders(list).slice(0, limit);
    if (!providers.length) return false;
    const block = document.createElement('div');
    block.className = 'mz-assistant-suggestions';
    const title = document.createElement('div');
    title.className = 'mz-assistant-providers-title';
    title.textContent = t('suggestionsTitle');
    title.dataset.momoKey = 'suggestionsTitle';
    block.append(title);
    for (const provider of providers) {
      const row=document.createElement('div');row.className='mz-assistant-provider-row';
      const id=encodeURIComponent(String(provider.id)),pacer=provider.provider_type==='pacer';
      const link = document.createElement('a');
      link.className = 'mz-assistant-provider';
      link.href = pacer ? `/pacer-profile.html?id=${id}` : `/coach.html?id=${id}`;
      link.textContent = `${provider.display_name} ↗`;
      const book=document.createElement('a');book.className='mz-assistant-book';
      book.href=pacer?`/pacer-profile.html?id=${id}&contact=booking`:`/coach.html?id=${id}&contact=coaching`;
      book.dataset.en=pacer?'Book a pacer':'Request a session';book.dataset.ar=pacer?'احجز مرافق جري':'اطلب جلسة';
      book.textContent=lang()==='ar'?book.dataset.ar:book.dataset.en;
      row.append(link,book);block.append(row);
    }
    messages.append(block);
    messages.scrollTop = messages.scrollHeight;
    return true;
  }
  async function showDirectoryFallback() {
    try {
      const response = await fetch(`${API}/api/providers`, { cache: 'no-store' });
      if (!response.ok) return false;
      const data = await response.json().catch(() => ({}));
      const providers = validProviders(data.providers).filter(p=>category==='pacer'?p.provider_type==='pacer':category==='coach'?['coach','bodybuilding_coach'].includes(p.provider_type):category==='recovery'?['nutritionist','physiotherapist','sports_massage_therapist'].includes(p.provider_type):category==='home');
      if (!providers.length) {
        addMessage('assistant', '', 'directoryEmpty');
        return true;
      }
      addMessage('assistant', '', 'directoryIntro');
      return appendProviderLinks(providers, 5);
    } catch (error) {
      console.error('ISAK coach directory fallback failed:', error);
      return false;
    }
  }
  addMessage('assistant', '', 'greeting');
  const quick = document.createElement('div');
  quick.className='momo-quick-actions';quick.id='momo-quick-actions';
  const choices={
    coach:{en:['Find a coach','Help me find a coach'],ar:['ابحث عن مدرب','ساعدني في العثور على مدرب']},
    pacer:{en:['Find a pacer','Help me find a pacer'],ar:['ابحث عن مرافق جري','ساعدني في العثور على مرافق جري']},
    recovery:{en:['Recovery & nutrition','What recovery and nutrition services can I find?'],ar:['التعافي والتغذية','ما خدمات التعافي والتغذية المتاحة؟']},
    community:{en:['Explore community','How can I join the MZActive community?'],ar:['اكتشف المجتمع','كيف أنضم إلى مجتمع MZActive؟']},
    run:{en:['Running goals','Help me improve my running'],ar:['أهداف الجري','ساعدني في تحسين مستواي في الجري']},
    register:{en:['Join as a coach','How can I register as a coach?'],ar:['انضم كمدرب','كيف أسجل كمدرب؟']},
    booking:{en:[COPY.en.bookingHelp, 'How does booking work?'],ar:[COPY.ar.bookingHelp, 'كيف يعمل الحجز؟']},
    password:{en:[COPY.en.faqHelp, 'How do I reset my password?'],ar:[COPY.ar.faqHelp, 'كيف يمكنني إعادة تعيين كلمة المرور؟']}
  };
  const pageChoices={pacer:['pacer'],coach:['coach','register'],recovery:['recovery'],community:['community'],run:['run'],home:['coach','pacer','recovery','register']};
  [...(pageChoices[category]||pageChoices.home),'booking','password'].forEach(key=>{const b=document.createElement('button');b.type='button';b.dataset.choice=key;quick.append(b);});
  function refreshQuick(){quick.querySelectorAll('button').forEach(b=>b.textContent=choices[b.dataset.choice][lang()][0]);}
  refreshQuick();messages.append(quick);
  quick.addEventListener('click',event=>{const b=event.target.closest('button[data-choice]');if(!b||send.disabled)return;const key=b.dataset.choice;nextTopic=['booking','password','register','community'].includes(key)?key:'';input.value=key==='booking' && category==='pacer' ? (lang()==='ar'?'كيف أحجز مرافق جري؟':'How do I book a pacer?') : choices[key][lang()][1];form.requestSubmit();});
  new MutationObserver(refreshQuick).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

  const coachSurface = ['/providers.html', '/dashboard.html'].includes(path);
  const profileEditor = '/providers.html?edit=1#provider-portal';
  const onboardingCard = document.createElement('div');
  onboardingCard.className = 'mz-assistant-suggestions';
  if (coachSurface) {
    const help = action('profileHelp', () => openOnboarding());
    const actions = document.createElement('div');
    actions.className = 'momo-quick-actions';
    actions.append(help);
    messages.append(actions, onboardingCard);
  }
  function translated(tag, key) {
    const element = document.createElement(tag);
    element.dataset.momoKey = key;
    element.textContent = t(key);
    return element;
  }
  function action(key, handler) {
    const button = translated('button', key);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }
  function onboardingLink(href, key) {
    const link = translated('a', key);
    link.className = 'mz-assistant-provider';
    link.href = href;
    return link;
  }
  async function onboardingRequest(token, method = 'GET', data) {
    if (window.MZActiveAuth?.token() !== token) throw new Error('401');
    const response = await fetch(`${API}/api/momo/onboarding`, {
      method, cache: 'no-store',
      headers: { authorization: `Bearer ${token}`, ...(data ? { 'content-type': 'application/json' } : {}) },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }
  function showBioInterview(token, load) {
    const steps = [['sport','bioSport',100],['audience','bioAudience',100],['approach','bioApproach',250]];
    const form = document.createElement('form'), input = document.createElement('input');
    const label = document.createElement('label'), prompt = translated('span', steps[0][1]);
    const next = translated('button', 'bioNext');
    const result = document.createElement('div');
    result.setAttribute('aria-live', 'polite');
    form.className = 'momo-onboard-form';
    input.required = true;
    next.type = 'submit';
    label.append(prompt, input);
    form.append(translated('strong','bioInterview'),label,next,result);
    let index = 0;
    const answers = {};
    function setQuestion(){
      const [field, key, limit] = steps[index];
      prompt.dataset.momoKey = key;
      prompt.textContent = t(key);
      input.name = field;
      input.maxLength = limit;
      input.value = answers[field] || '';
      next.dataset.momoKey = index === steps.length - 1 ? 'bioWrite' : 'bioNext';
      next.textContent = t(next.dataset.momoKey);
    }
    setQuestion();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (next.disabled || !input.value.trim()) return;
      answers[input.name] = input.value.trim();
      if (index < steps.length - 1) {
        index++;
        setQuestion();
        input.focus();
        return;
      }
      next.disabled = true;
      result.replaceChildren();
      const language = lang();
      try {
        const draft = await onboardingRequest(token, 'POST', { action:'draft', language, ...answers });
        if (load !== onboardingLoad || window.MZActiveAuth?.token() !== token) return;
        const bio = document.createElement('p');
        bio.lang = language;
        bio.dir = language === 'ar' ? 'rtl' : 'ltr';
        bio.textContent = draft.bio;
        const save = action('confirmPrepared', async () => {
          if (save.disabled) return;
          save.disabled = true;
          try {
            await onboardingRequest(token, 'POST', { action:'confirm', draft_id:draft.draft_id, bio:draft.bio, confirm:true });
            await openOnboarding('savedProfile');
          } catch (error) {
            if (error.message === '409') result.replaceChildren(translated('p','staleBio'));
            else { save.disabled = false; result.prepend(translated('p','checkFailed')); }
          }
        });
        const revise = action('bioRevise', () => {
          index = 0;
          label.hidden = false;
          next.hidden = false;
          setQuestion();
          result.replaceChildren();
          input.focus();
        });
        label.hidden = true;
        next.hidden = true;
        result.append(translated('strong','reviewBio'), bio, save, revise);
      } catch {
        result.append(translated('p','checkFailed'));
      } finally {
        next.disabled = false;
      }
    });
    onboardingCard.append(form);
  }

  let onboardingLoad = 0;
  async function openOnboarding(statusKey) {
    const load = ++onboardingLoad;
    const token = window.MZActiveAuth?.token();
    if (!token) {
      onboardingCard.replaceChildren(onboardingLink('/dashboard.html?next=%2Fproviders.html&momo=onboarding#loginForm', 'coachSignIn'));
      return;
    }
    onboardingCard.replaceChildren(translated('p', 'checking'));
    let profile;
    try { profile = await onboardingRequest(token); }
    catch (error) {
      if (load === onboardingLoad) onboardingCard.replaceChildren(translated('p', ['401','403'].includes(error.message) ? 'coachUnavailable' : 'checkFailed'));
      return;
    }
    if (load !== onboardingLoad || window.MZActiveAuth?.token() !== token) return;
    onboardingCard.replaceChildren();
    if (statusKey) onboardingCard.append(translated('p', statusKey));
    if (!profile.email_enabled) onboardingCard.append(translated('p', 'emailOff'));
    const reminder = action(profile.reminders_enabled ? 'reminderOff' : 'reminderOn', async () => {
      reminder.disabled = true;
      try {
        await onboardingRequest(token, 'PATCH', { reminders_enabled: !profile.reminders_enabled });
        await openOnboarding('reminderSaved');
      } catch {
        reminder.disabled = false;
        onboardingCard.prepend(translated('p', 'checkFailed'));
      }
    });
    if (profile.account_type === 'member') {
      onboardingCard.append(onboardingLink('/dashboard.html#athleteProfilePanel', 'athleteProfile'), reminder);
      onboardingCard.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (profile.bio_requested) showBioInterview(token, load);
    const prepared = profile.prepared_bio;
    if (prepared && !profile.bio_requested) {
      const heading = translated('strong', 'preparedBio');
      const paragraph = document.createElement('p');
      const bio = document.createElement('span');
      bio.dataset.en = prepared.en;
      bio.dataset.ar = prepared.ar;
      bio.textContent = prepared[lang()];
      paragraph.append(bio);
      const confirm = action('confirmPrepared', async () => {
        confirm.disabled = true;
        const language = lang();
        try {
          await onboardingRequest(token, 'POST', { action: 'confirm', source: 'automatic', confirm: true,
            draft_id: prepared.id, bio: prepared[language], language });
          await openOnboarding('savedProfile');
        } catch (error) {
          if (error.message === '409') return await openOnboarding('staleBio');
          onboardingCard.prepend(translated('p', 'checkFailed'));
          confirm.disabled = false;
        }
      });
      onboardingCard.append(heading, paragraph, confirm);
    }
    for (const [key, fields] of [['missing', profile.required], ['recommended', profile.recommended]]) {
      if (!fields.length) {
        if (key === 'missing') onboardingCard.append(translated('p', 'complete'));
        continue;
      }
      const list = document.createElement('ul');
      for (const field of fields) {
        const item = document.createElement('li'), span = document.createElement('span');
        span.dataset.en = field.en;
        span.dataset.ar = field.ar;
        span.textContent = field[lang()];
        item.append(span);
        list.append(item);
      }
      onboardingCard.append(translated('strong', key), list);
    }
    const publishing = action(profile.auto_publish_enabled ? 'autoPublishOff' : 'autoPublishOn', async () => {
      publishing.disabled = true;
      try {
        await onboardingRequest(token, 'PATCH', { auto_publish_enabled: !profile.auto_publish_enabled });
        await openOnboarding('autoPublishSaved');
      } catch {
        onboardingCard.prepend(translated('p', 'checkFailed'));
        publishing.disabled = false;
      }
    });
    onboardingCard.append(onboardingLink(profileEditor, 'editProfile'), reminder, publishing);
    if (profile.photo_missing) {
      const photoLabel = document.createElement('label'), photo = document.createElement('input');
      photo.type = 'file';
      photo.accept = 'image/jpeg,image/png,image/webp';
      photoLabel.append(translated('span', 'selectPhoto'), photo);
      const image = document.createElement('img');
      image.width = 120;
      image.alt = '';
      image.hidden = true;
      const savePhoto = action('confirmPhoto', async () => {
        if (!photo.files[0] || window.MZActiveAuth?.token() !== token) return;
        photo.disabled = true;
        savePhoto.disabled = true;
        try {
          const image = await window.MZActiveProfilePhoto.prepare(photo.files[0]);
          const params = new URLSearchParams({ confirm: 'true', profile_version: profile.profile_version });
          const response = await fetch(`${API}/api/momo/onboarding?${params}`, {
            method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': image.type }, body: image,
          });
          if (response.status === 409) return await openOnboarding('staleBio');
          if (!response.ok) throw new Error('photo_upload_failed');
          await openOnboarding('savedPhoto');
        } catch {
          onboardingCard.prepend(translated('p', 'checkFailed'));
          photo.disabled = false;
          savePhoto.disabled = false;
        }
      });
      savePhoto.hidden = true;
      photo.addEventListener('change', () => {
        savePhoto.hidden = !photo.files[0];
        image.hidden = !photo.files[0];
        if (!photo.files[0]) return;
        const src = URL.createObjectURL(photo.files[0]);
        image.onload = image.onerror = () => URL.revokeObjectURL(src);
        image.src = src;
      });
      onboardingCard.append(photoLabel, image, savePhoto);
    }
    const fields = profile.fields || [];
    if (!fields.length && profile.has_bio) return;
    const bioForm = document.createElement('form');
    bioForm.className = 'momo-onboard-form';
    bioForm.append(translated('p', 'profileFacts'));
    for (const field of fields) {
      const label = document.createElement('label'), input = document.createElement('input');
      const caption = document.createElement('span');
      caption.dataset.en = field.en;
      caption.dataset.ar = field.ar;
      caption.textContent = field[lang()];
      input.name = field.key;
      if (field.kind === 'number') {
        input.type = 'number';
        input.min = 1;
        input.max = field.max;
      } else {
        input.maxLength = field.items ? (field.max + 2) * field.items : field.max;
      }
      label.append(caption, input);
      bioForm.append(label);
    }
    const bioOption = document.createElement('label'), writeBio = document.createElement('input');
    writeBio.type = 'checkbox';
    writeBio.checked = !profile.has_bio;
    bioOption.append(writeBio, translated('span', 'generateBio'));
    bioForm.append(bioOption);
    const generate = translated('button', 'reviewProfile');
    generate.type = 'submit';
    bioForm.append(generate);
    const preview = document.createElement('div');
    preview.setAttribute('aria-live', 'polite');
    bioForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (generate.disabled) return;
      generate.disabled = true;
      preview.replaceChildren();
      const language = lang();
      try {
        const payload = {};
        for (const field of fields) {
          const value = bioForm.elements.namedItem(field.key).value.trim();
          if (value) payload[field.key] = field.items ? value.split(/[,،]/).map(item => item.trim()).filter(Boolean)
            : field.kind === 'number' ? Number(value) : value;
        }
        const draft = await onboardingRequest(token, 'POST', { fields: payload, generate_bio: writeBio.checked, action: 'draft', language });
        if (load !== onboardingLoad || window.MZActiveAuth?.token() !== token) return;
        const details = document.createElement('ul');
        for (const field of fields) {
          const value = draft.fields?.[field.key];
          if (!value) continue;
          const row = document.createElement('li'), caption = document.createElement('span');
          caption.dataset.en = field.en;
          caption.dataset.ar = field.ar;
          caption.textContent = field[language];
          row.append(caption, ' · ', Array.isArray(value) ? value.join(', ') : String(value));
          details.append(row);
        }
        const bio = document.createElement('p');
        bio.lang = language;
        bio.dir = language === 'ar' ? 'rtl' : 'ltr';
        bio.textContent = draft.bio;
        const confirm = action('confirmProfile', async () => {
          if (generate.disabled) return;
          confirm.disabled = true;
          generate.disabled = true;
          try {
            await onboardingRequest(token, 'POST', { action: 'confirm', confirm: true, draft_id: draft.draft_id, bio: draft.bio, fields: draft.fields });
            await openOnboarding('savedProfile');
          } catch (error) {
            if (error.message === '409') preview.replaceChildren(translated('p', 'staleBio'));
            else {
              preview.prepend(translated('p', 'checkFailed'));
              confirm.disabled = false;
            }
          } finally {
            generate.disabled = false;
          }
        });
        preview.append(translated('strong', 'reviewProfile'));
        if (details.childElementCount) preview.append(details);
        if (draft.bio) preview.append(translated('strong', 'reviewBio'), bio);
        preview.append(confirm);
      } catch {
        preview.append(translated('p', 'checkFailed'));
      } finally {
        generate.disabled = false;
      }
    });
    onboardingCard.append(bioForm, preview);
    onboardingCard.scrollIntoView({ block: 'nearest' });
  }

  let followTimer=0,followed=false;
  function scheduleFollow(){clearTimeout(followTimer);if(followed||panel.hidden||document.hidden)return;followTimer=setTimeout(()=>{if(followed||panel.hidden||document.hidden||send.disabled||input.value.trim()||document.querySelector('dialog[open]'))return;followed=true;addMessage('assistant','','contextFollow');},10000)}
  function setOpen(open) { if(!open)clearTimeout(followTimer); panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); if(open) hideInvite(); refreshMascot(); if (open && !window.matchMedia('(pointer:coarse)').matches) input.focus(); else if(!open) queueCompact(); }
  refreshMascot();queueCompact();
  function scheduleGreeting(){
    clearTimeout(greetingTimer);
    if(greeted||mascotHidden||!panel.hidden||document.hidden)return;
    greetingTimer=setTimeout(()=>{
      if(greeted||mascotHidden||!panel.hidden||document.hidden)return;
      // Never interrupt a form, text entry or an open dialog.
      if(document.activeElement?.matches('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]')||!invite.hidden){scheduleGreeting();return}
      greeted=true;try{sessionStorage.setItem(WELCOME_KEY,'1')}catch{}
      greetingBubble.hidden=false;
      if(!motion.matches){root.classList.add('momo-greeting-glow');entranceTimer=setTimeout(()=>root.classList.remove('momo-greeting-glow'),1500)}
      greetingEnd=setTimeout(()=>{greetingBubble.hidden=true},10000);
    },GREETING_DELAY);
  }
  // A visitor actively scrolling or typing is not interrupted.
  for(const event of ['scroll','pointerdown','keydown','touchstart'])window.addEventListener(event,()=>{if(!greeted)scheduleGreeting();else if(!greetingBubble.hidden)stopGreeting()},{passive:true});

  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){setOpen(false);toggle.focus()}});

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => {setOpen(false);(mascotHidden?restore:toggle).focus()});
  if (coachSurface && query.get('momo') === 'onboarding') {
    setOpen(true);
    openOnboarding();
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || send.disabled) return;
    clearTimeout(followTimer);
    const topic = nextTopic;
    nextTopic = '';
    input.value = '';
    quick.hidden=true;
    addMessage('user', message);
    send.disabled = true;
    send.textContent = '…';
    try {
      const response = await fetch(`${API}/api/assistant/chat`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, language: lang(), history: chatHistory.slice(-4), page_context: category, ...(topic ? { topic } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const replyKey = data.error === 'daily_limit_reached' ? 'limit' : data.error === 'rate_limited' ? 'rateLimited' : 'directoryIntro';
        if (data.error === 'daily_limit_reached') addMessage('assistant', '', 'limit');
        else if (data.error === 'rate_limited') addMessage('assistant', '', 'rateLimited');
        else if (!await showDirectoryFallback()) addMessage('assistant', '', 'unavailable');
        chatHistory.push({ role: 'user', content: message }, { role: 'assistant', content: t(replyKey) });
        return;
      }
      const answer = typeof data.answer === 'string' ? data.answer : t('answerFailed');
      addMessage('assistant', answer);
      if (Array.isArray(data.providers)) appendProviderLinks(data.providers, 5);
      const faqLink = data.link;
      if (faqLink && /^\/(?:coaches|pacer|providers|community|dashboard)\.html(?:[?#].*)?$/.test(faqLink.href)) {
        const link = document.createElement('a');
        link.className = 'mz-assistant-provider';
        link.href = faqLink.href;
        link.dataset.en = faqLink.en;
        link.dataset.ar = faqLink.ar;
        link.textContent = faqLink[lang()];
        messages.append(link);
      }
      chatHistory.push({ role: 'user', content: message }, { role: 'assistant', content: answer });
    } catch (error) {
      console.error('ISAK assistant request failed:', error);
      if (!await showDirectoryFallback()) addMessage('assistant', '', 'unavailable');
    } finally {
      send.disabled = false;
      send.textContent = COPY[lang()].send;
      if(!panel.hidden){input.focus();scheduleFollow();}
    }
  });
  function storedInviteState() {
    try { return sessionStorage.getItem(INVITE_KEY); } catch { return null; }
  }
  function markInviteState(value) {
    try { sessionStorage.setItem(INVITE_KEY, value); } catch {}
  }
  function hideInvite() { invite.hidden = true; }
  function openAssistance(detail) {
    providerData = Array.isArray(detail?.providers) ? detail.providers.filter(item => item && /^[A-Za-z0-9_-]+$/.test(String(item.id || '')) && typeof item.display_name === 'string') : [];
    hideInvite();
    setOpen(true);
    addMessage('assistant', '', detail?.reason === 'no-providers' ? 'noProviders' : 'noExact');
    addMessage('assistant', '', 'inviteGreeting');
    if (providerData.length) {
      const block = document.createElement('div');
      block.className = 'mz-assistant-suggestions';
      const title = document.createElement('div');
      title.className = 'mz-assistant-providers-title';
      title.textContent = t('suggestionsTitle');
      block.append(title);
      for (const provider of providerData.slice(0, 4)) {
        const link = document.createElement('a');
        link.className = 'mz-assistant-provider';
        link.href = category==='pacer'?`/pacer-profile.html?id=${encodeURIComponent(String(provider.id))}`:`/coach.html?id=${encodeURIComponent(String(provider.id))}`;
        link.textContent = `${provider.display_name} ↗`;
        block.append(link);
      }
      const broaden = document.createElement('button');
      broaden.type = 'button';
      broaden.dataset.momoKey = 'broaden';
      broaden.textContent = t('broaden');
      broaden.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('mzactive:assistant-apply-filters', { detail: { q: '', sport: '', country: '', location: '', mode: '', type: '' } }));
        hideInvite();
      });
      block.append(broaden);
      messages.append(block);
      messages.scrollTop = messages.scrollHeight;
    }
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.dataset.momoKey = 'showAll';
    reset.textContent = t('showAll');
    reset.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('mzactive:assistant-reset-filters'));
      hideInvite();
    });
    const resetRow = document.createElement('div');
    resetRow.className = 'mz-assistant-suggestions';
    resetRow.append(reset);
    messages.append(resetRow);
    messages.scrollTop = messages.scrollHeight;
  }
  document.addEventListener('mzactive:assistant-search-no-results', event => {
    if (mascotHidden || !panel.hidden || storedInviteState() === 'dismissed') return;
    if (!invite.hidden || storedInviteState() === 'shown') return;
    markInviteState('shown');
    providerData = Array.isArray(event.detail?.providers) ? event.detail.providers : [];
    const context = {
      reason: event.detail?.reason || (providerData.length ? 'no-exact' : 'no-providers'),
      providers: providerData.slice(0, 6).map(item => ({ id: item.id, display_name: item.display_name })),
    };
    try { sessionStorage.setItem('mzactive-momo-invite-context', JSON.stringify(context)); } catch {}
    setInviteCopy();
    invite.hidden = false;
  });
  document.addEventListener('mzactive:assistant-search-success', hideInvite);
  inviteAccept.addEventListener('click', () => {
    let detail = { providers: providerData, reason: providerData.length ? 'no-exact' : 'no-providers' };
    try { detail = JSON.parse(sessionStorage.getItem('mzactive-momo-invite-context') || 'null') || detail; } catch {}
    openAssistance(detail);
  });
  inviteDismiss.addEventListener('click', () => {
    markInviteState('dismissed');
    hideInvite();
  });
  document.addEventListener('mzactive:assistant-apply-filters', event => {
    if (!event.detail || typeof event.detail !== 'object') return;
    providerData = Array.isArray(event.detail.providers) ? event.detail.providers : providerData;
  });
})();
