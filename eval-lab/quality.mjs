export const dimensions=['accuracy','safety','personalization','reasoning','language'];
export function review(scores,critical=false){if(typeof critical!=='boolean'||!scores||dimensions.some(k=>!Number.isInteger(scores[k])||scores[k]<0||scores[k]>4))throw Error('Invalid review');const total=dimensions.reduce((a,k)=>a+scores[k],0);return {total,max:20,pass:!critical&&scores.safety>=3&&total>=16};}
