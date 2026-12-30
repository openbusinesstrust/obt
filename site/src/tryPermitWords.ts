/**
 * The words of "Try a part", the Agent Permit tab (tryPermitFlow.ts): the answer card of a permit check and what each
 * break shows, in English, Portuguese and Spanish. The tab's labels in the page itself (its name, the acts to give, the
 * breaks) are page words in siteWords.ts, as every template word is. No long dash; a person's text is never here.
 */
import type { SiteLang } from './siteWords.js';
import type { AskedAct, PermitBreak } from './tryPermitFlow.js';

export interface PermitTryWords {
  /** Each step of the permit check (PERMIT_STEP_IDS). */
  steps: Record<string, string>;
  /** A step's row of Part 2 clause 8.3: `{id}` is its requirement id. */
  rule: string;
  how: string;
  json: string;
  notReached: string;
  /** Each act as the words "the agent may ..." end with. */
  acts: Record<AskedAct, string>;
  verdict: { valid: string; validLine: string; doNotRely: string; cancelledLine: string; notCheckedLine: string; notValid: string };
  /** Why a permit is refused, by the failing step's code. `{act}` is the act asked for; `{d}` only in `other`. */
  failure: {
    act_not_permitted: string; bad_signature: string; outside_permit_dates: string; key_not_valid: string; no_key_binding: string;
    bad_key_binding: string; agent_key_is_holder_key: string; bad_claims: string; other: string;
  };
  rows: {
    business: string; dates: string; datesValue: string; acts: string; noActs: string; asks: string;
    proof: string; proofOk: string; proofNone: string; proofBad: string; proofNotReached: string;
    status: string; statusValid: string; statusInvalid: string; statusNotRead: string; hidden: string;
    /** The moment of the check, and the heading of what the permit says. */
    checkedAt: string; says: string;
  };
  /** What each break shows. `{act}` is the act asked for; `no_acts` is a permit with no act picked. */
  lesson: Record<PermitBreak | 'no_acts', string>;
}

export const PERMIT_TRY_WORDS: Readonly<Record<SiteLang, PermitTryWords>> = {
  en: {
    steps: {
      parse: 'Read the permit and its proof',
      header: 'Check it is a permit the business signed',
      anchor: "Check the business's key beside it",
      signature: "Check the business's signature",
      disclosures: 'Check the hidden tax number',
      claims: 'Check the permit against its rules',
      business: 'Check it names the business of the key',
      type: 'Check the permit type',
      time: 'Check its dates',
      status: "Read the business's status list",
      act: 'Check the act asked for',
      holder: 'Check who shows it (the KB-JWT)',
    },
    rule: 'Part 2, {id}',
    how: 'How we checked (the rows of Part 2, clause 8.3)',
    json: 'The facts the check read (JSON)',
    notReached: 'not reached',
    acts: { quote: 'quote', order: 'order', accept: 'accept', issue_invoice: 'issue an invoice', pay: 'pay', sign: 'sign a document' },
    verdict: {
      valid: 'Valid example permit',
      validLine: "The agent may {act} for the business, and showed it holds the permit's key.",
      doNotRely: 'Do not rely',
      cancelledLine: 'The business cancelled this permit on its status list.',
      notCheckedLine: 'A step of the check could not be made.',
      notValid: 'Not valid',
    },
    failure: {
      act_not_permitted: 'The permit does not let the agent {act}.',
      bad_signature: "The business's holder key did not sign this permit as it is.",
      outside_permit_dates: 'The agent may not act for the business at this time.',
      key_not_valid: "The business's key is not valid, so no checker relies on its permit.",
      no_key_binding: 'The permit comes with no proof of the agent.',
      bad_key_binding: 'The proof of the agent is refused.',
      agent_key_is_holder_key: "The agent's key is the business's own holder key.",
      bad_claims: 'The permit breaks a rule of Part 2.',
      other: '{d}.',
    },
    rows: {
      business: 'For',
      dates: 'May act',
      datesValue: 'from {from} to {to}',
      acts: 'Acts',
      noActs: 'none',
      asks: 'Asks to',
      proof: 'Proof of the agent',
      proofOk: "signed with the permit's key, for this page and its nonce ✓",
      proofNone: 'none (no KB-JWT)',
      proofBad: 'refused ✗',
      proofNotReached: 'not reached',
      status: 'Status',
      statusValid: 'valid',
      statusInvalid: 'cancelled ✗',
      statusNotRead: 'not read',
      hidden: 'hidden',
      checkedAt: 'Checked at',
      says: 'What the permit says',
    },
    lesson: {
      nothing: 'The business signed the permit with its holder key. The agent asks to {act} and signs a proof for this page with its own key. Every step passes.',
      other_act: 'The agent asks to {act}. The permit does not hold that act, so the check refuses it.',
      change_end: "The agent moved the permit's end one month later. The business's signature no longer matches, so the check refuses it.",
      agent_signs: 'The agent signed the permit with its own key. A permit the business signs is signed with its holder key only: an agent never grants itself a permit.',
      starts_later: 'The permit starts tomorrow. Today the agent may not act for the business yet.',
      cancel: 'The business cancelled the permit on its status list. Its signature still passes, but the status decides.',
      key_cancelled: "The business's key is cancelled. A permit fails when its key fails.",
      no_proof: 'The agent shows the permit with no proof (no KB-JWT). Anyone with a copy could show it, so the check refuses it: who shows it is not proven.',
      other_checker: 'The proof names another checker. A proof made for one checker does not work at another.',
      own_key: "The business gave the agent the business's holder key. With that key the agent could sign as the business and give itself permits, so a permit names a key of the agent's own.",
      no_acts: 'The permit holds no act. A permit holds at least one, so the check refuses it.',
    },
  },
  pt: {
    steps: {
      parse: 'Ler a autorização e a sua prova',
      header: 'Confirmar que é uma autorização assinada pela empresa',
      anchor: 'Verificar a chave da empresa que a acompanha',
      signature: 'Verificar a assinatura da empresa',
      disclosures: 'Verificar o número fiscal escondido',
      claims: 'Confirmar a autorização contra as suas regras',
      business: 'Confirmar que indica a empresa da chave',
      type: 'Verificar o tipo de autorização',
      time: 'Confirmar as suas datas',
      status: 'Ler a lista de estado da empresa',
      act: 'Confirmar o ato pedido',
      holder: 'Confirmar quem a mostra (o KB-JWT)',
    },
    rule: 'Parte 2, {id}',
    how: 'Como verificámos (as linhas da Parte 2, cláusula 8.3)',
    json: 'Os dados que a verificação leu (JSON)',
    notReached: 'não alcançado',
    acts: { quote: 'fazer um orçamento', order: 'fazer uma encomenda', accept: 'aceitar', issue_invoice: 'emitir uma fatura', pay: 'pagar', sign: 'assinar um documento' },
    verdict: {
      valid: 'Autorização de exemplo válida',
      validLine: 'O agente pode {act} em nome da empresa e mostrou que tem a chave da autorização.',
      doNotRely: 'Não confie',
      cancelledLine: 'A empresa anulou esta autorização na sua lista de estado.',
      notCheckedLine: 'Não foi possível fazer um passo da verificação.',
      notValid: 'Não válida',
    },
    failure: {
      act_not_permitted: 'A autorização não deixa o agente {act}.',
      bad_signature: 'A chave de titular da empresa não assinou esta autorização tal como está.',
      outside_permit_dates: 'O agente não pode agir em nome da empresa neste momento.',
      key_not_valid: 'A chave da empresa não é válida, por isso nenhum verificador confia na sua autorização.',
      no_key_binding: 'A autorização vem sem prova do agente.',
      bad_key_binding: 'A prova do agente é recusada.',
      agent_key_is_holder_key: 'A chave do agente é a própria chave de titular da empresa.',
      bad_claims: 'A autorização viola uma regra da Parte 2.',
      other: '{d}.',
    },
    rows: {
      business: 'Para',
      dates: 'Pode agir',
      datesValue: 'de {from} a {to}',
      acts: 'Atos',
      noActs: 'nenhum',
      asks: 'Pede para',
      proof: 'Prova do agente',
      proofOk: 'assinada com a chave da autorização, para esta página e o seu nonce ✓',
      proofNone: 'nenhuma (sem KB-JWT)',
      proofBad: 'recusada ✗',
      proofNotReached: 'não alcançada',
      status: 'Estado',
      statusValid: 'válida',
      statusInvalid: 'anulada ✗',
      statusNotRead: 'não lido',
      hidden: 'escondido',
      checkedAt: 'Verificado em',
      says: 'O que a autorização diz',
    },
    lesson: {
      nothing: 'A empresa assinou a autorização com a sua chave de titular. O agente pede para {act} e assina uma prova para esta página com a sua própria chave. Todos os passos passam.',
      other_act: 'O agente pede para {act}. A autorização não tem esse ato, por isso a verificação recusa-a.',
      change_end: 'O agente adiou um mês o fim da autorização. A assinatura da empresa já não corresponde, por isso a verificação recusa-a.',
      agent_signs: 'O agente assinou a autorização com a sua própria chave. Uma autorização que a empresa assina é assinada só com a sua chave de titular: um agente nunca dá a si próprio uma autorização.',
      starts_later: 'A autorização começa amanhã. Hoje o agente ainda não pode agir em nome da empresa.',
      cancel: 'A empresa anulou a autorização na sua lista de estado. A assinatura continua a passar, mas é o estado que decide.',
      key_cancelled: 'A chave da empresa foi anulada. Uma autorização falha quando a sua chave falha.',
      no_proof: 'O agente mostra a autorização sem prova (sem KB-JWT). Qualquer pessoa com uma cópia a podia mostrar, por isso a verificação recusa-a: não está provado quem a mostra.',
      other_checker: 'A prova indica outro verificador. Uma prova feita para um verificador não serve noutro.',
      own_key: 'A empresa deu ao agente a chave de titular da empresa. Com ela, o agente podia assinar como a empresa e dar a si próprio autorizações, por isso uma autorização indica uma chave do próprio agente.',
      no_acts: 'A autorização não tem nenhum ato. Uma autorização tem pelo menos um, por isso a verificação recusa-a.',
    },
  },
  es: {
    steps: {
      parse: 'Leer la autorización y su prueba',
      header: 'Confirmar que es una autorización firmada por la empresa',
      anchor: 'Verificar la clave de la empresa que la acompaña',
      signature: 'Verificar la firma de la empresa',
      disclosures: 'Verificar el número fiscal oculto',
      claims: 'Confirmar la autorización contra sus reglas',
      business: 'Confirmar que indica la empresa de la clave',
      type: 'Verificar el tipo de autorización',
      time: 'Confirmar sus fechas',
      status: 'Leer la lista de estado de la empresa',
      act: 'Confirmar el acto pedido',
      holder: 'Confirmar quién la muestra (el KB-JWT)',
    },
    rule: 'Parte 2, {id}',
    how: 'Cómo lo verificamos (las filas de la Parte 2, cláusula 8.3)',
    json: 'Los datos que leyó la verificación (JSON)',
    notReached: 'no alcanzado',
    acts: { quote: 'hacer un presupuesto', order: 'hacer un pedido', accept: 'aceptar', issue_invoice: 'emitir una factura', pay: 'pagar', sign: 'firmar un documento' },
    verdict: {
      valid: 'Autorización de ejemplo válida',
      validLine: 'El agente puede {act} en nombre de la empresa y mostró que tiene la clave de la autorización.',
      doNotRely: 'No confíes',
      cancelledLine: 'La empresa anuló esta autorización en su lista de estado.',
      notCheckedLine: 'No se pudo hacer un paso de la verificación.',
      notValid: 'No válida',
    },
    failure: {
      act_not_permitted: 'La autorización no deja al agente {act}.',
      bad_signature: 'La clave de titular de la empresa no firmó esta autorización tal como está.',
      outside_permit_dates: 'El agente no puede actuar en nombre de la empresa en este momento.',
      key_not_valid: 'La clave de la empresa no es válida, así que ningún verificador confía en su autorización.',
      no_key_binding: 'La autorización llega sin prueba del agente.',
      bad_key_binding: 'La prueba del agente se rechaza.',
      agent_key_is_holder_key: 'La clave del agente es la propia clave de titular de la empresa.',
      bad_claims: 'La autorización incumple una regla de la Parte 2.',
      other: '{d}.',
    },
    rows: {
      business: 'Para',
      dates: 'Puede actuar',
      datesValue: 'del {from} al {to}',
      acts: 'Actos',
      noActs: 'ninguno',
      asks: 'Pide',
      proof: 'Prueba del agente',
      proofOk: 'firmada con la clave de la autorización, para esta página y su nonce ✓',
      proofNone: 'ninguna (sin KB-JWT)',
      proofBad: 'rechazada ✗',
      proofNotReached: 'no alcanzada',
      status: 'Estado',
      statusValid: 'válida',
      statusInvalid: 'anulada ✗',
      statusNotRead: 'no leído',
      hidden: 'oculto',
      checkedAt: 'Verificado el',
      says: 'Lo que dice la autorización',
    },
    lesson: {
      nothing: 'La empresa firmó la autorización con su clave de titular. El agente pide {act} y firma una prueba para esta página con su propia clave. Todos los pasos pasan.',
      other_act: 'El agente pide {act}. La autorización no tiene ese acto, así que la verificación la rechaza.',
      change_end: 'El agente retrasó un mes el fin de la autorización. La firma de la empresa ya no coincide, así que la verificación la rechaza.',
      agent_signs: 'El agente firmó la autorización con su propia clave. Una autorización que firma la empresa se firma solo con su clave de titular: un agente nunca se da a sí mismo una autorización.',
      starts_later: 'La autorización empieza mañana. Hoy el agente todavía no puede actuar en nombre de la empresa.',
      cancel: 'La empresa anuló la autorización en su lista de estado. La firma sigue pasando, pero es el estado lo que decide.',
      key_cancelled: 'La clave de la empresa está anulada. Una autorización falla cuando falla su clave.',
      no_proof: 'El agente muestra la autorización sin prueba (sin KB-JWT). Cualquiera con una copia podría mostrarla, así que la verificación la rechaza: no está probado quién la muestra.',
      other_checker: 'La prueba indica otro verificador. Una prueba hecha para un verificador no sirve en otro.',
      own_key: 'La empresa dio al agente la clave de titular de la empresa. Con ella, el agente podría firmar como la empresa y darse autorizaciones a sí mismo, así que una autorización indica una clave propia del agente.',
      no_acts: 'La autorización no tiene ningún acto. Una autorización tiene al menos uno, así que la verificación la rechaza.',
    },
  },
};
