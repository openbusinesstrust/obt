/**
 * The words of "Try a part", the Business Key tab (tryKeyFlow.ts): the answer card of a key check and what each break
 * shows, in English, Portuguese and Spanish. The tab's labels in the page itself (its name, the facts to show, the
 * breaks) are page words in siteWords.ts, as every template word is. No long dash; a person's text is never here.
 */
import type { KeyStepId } from '@openbusinesstrust/checker';
import { fillWord, type SiteLang } from './siteWords.js';
import type { KeyBreak } from './tryKeyFlow.js';

/** The facts a key shows in clear or by a disclosure, as the card lists them (OBT Part 1 clauses 5.3 and 5.4). */
export const KEY_CARD_FACTS = ['name', 'tax_id', 'vat_id', 'country', 'legal_form', 'vat_number_valid', 'activity_registered_at_least_years', 'tax_portal_access_proven'] as const;
export type KeyCardFact = (typeof KEY_CARD_FACTS)[number];

export interface KeyTryWords {
  steps: Record<KeyStepId, string>;
  /** A step's row of Part 1 clause 8.2: `{id}` is its requirement id. */
  rule: string;
  how: string;
  json: string;
  notReached: string;
  verdict: { valid: string; validLine: string; noProof: string; noProofLine: string; cancelled: string; cancelledLine: string; notValid: string };
  /** Why a key is not valid, by the failing step's code; `{d}` is the step's own detail. */
  failure: { bad_disclosure: string; bad_signature: string; bad_key_binding: string; seal_revoked: string; out_of_time: string; other: string };
  facts: {
    sealedBy: string; proof: string; proofOk: string; proofNone: string; proofBad: string; proofNotReached: string;
    status: string; statusValid: string; statusInvalid: string; statusNotRead: string;
    title: string; hidden: string; yes: string; no: string; years: string;
    /** Under the facts: why the tax and VAT numbers can be equal, and where a company number is (OBT Part 1 clause 4.4). */
    idsNote: string;
    labels: Record<KeyCardFact, string>;
    legalForm: Record<'sole_trader' | 'company' | 'other_legal_person', string>;
  };
  /** What each break shows. `{fact}` is the changed fact's place in the key; `change_fact_clear` is "change a fact" with no fact shown. */
  lesson: Record<KeyBreak | 'change_fact_clear', string>;
}

export const KEY_TRY_WORDS: Readonly<Record<SiteLang, KeyTryWords>> = {
  en: {
    steps: {
      parse: 'Read the key and its proof',
      header: "Find the seal's certificate and its chain to the issuer list",
      signature: 'Check the seal',
      revocation: 'Check the seal was not revoked',
      disclosures: 'Check each shown fact against the seal',
      claims: 'Check the facts against the key rules',
      listed_facts: 'Check the issuer is listed for each fact',
      type: 'Check the key type',
      time: 'Check it is in force',
      status: 'Read the status list',
      holder: 'Check who shows it (the KB-JWT)',
    },
    rule: 'Part 1, {id}',
    how: 'How we checked (the rows of Part 1, clause 8.2)',
    json: 'The facts the check read (JSON)',
    notReached: 'not reached',
    verdict: {
      valid: 'Valid example key',
      validLine: 'Shown by its holder to this page, for this check.',
      noProof: 'Facts hold, holder not proven',
      noProofLine: 'With no KB-JWT, anyone who has a copy of the key can show it.',
      cancelled: 'Do not rely',
      cancelledLine: 'The issuer cancelled this key on its status list.',
      notValid: 'Not valid',
    },
    failure: {
      bad_disclosure: 'A shown fact does not match what the issuer sealed.',
      bad_signature: 'The seal does not match: the key was changed after it was sealed.',
      bad_key_binding: 'The proof of the holder is refused.',
      seal_revoked: "The issuer's seal was revoked before this check.",
      out_of_time: 'The key is not in force now: its end date has passed.',
      other: '{d}.',
    },
    facts: {
      sealedBy: 'Sealed by',
      proof: 'Proof of the holder',
      proofOk: 'signed by its holder key, for this page and its nonce ✓',
      proofNone: 'none (no KB-JWT)',
      proofBad: 'refused ✗',
      proofNotReached: 'not reached',
      status: 'Status',
      statusValid: 'valid',
      statusInvalid: 'cancelled ✗',
      statusNotRead: 'not read',
      title: 'What the key shows',
      idsNote: 'In Portugal the VAT number is the tax number with PT in front. In many countries the two are different numbers. A company\'s key can also show its EUID, which holds its company number. A sole trader has none.',
      hidden: 'hidden',
      yes: 'yes',
      no: 'no',
      years: '{n} years',
      labels: {
        name: 'Name',
        tax_id: 'Tax number',
        vat_id: 'VAT number',
        country: 'Country',
        legal_form: 'Legal form',
        vat_number_valid: 'VAT number checked in VIES',
        activity_registered_at_least_years: 'Registered for at least',
        tax_portal_access_proven: 'Tax portal access proven',
      },
      legalForm: { sole_trader: 'Sole trader', company: 'Company', other_legal_person: 'Other legal person' },
    },
    lesson: {
      nothing: 'The business shows only the facts it picked, and signs a proof for this page with its holder key. Every step passes.',
      change_fact: 'The fact {fact} was changed after the business showed it. Its digest no longer matches one the issuer sealed, so the check refuses it.',
      change_fact_clear: 'No fact was picked, so a fact this key shows in clear was changed: {fact}. It is under the issuer\'s seal, so the seal no longer matches.',
      no_proof: 'The key is shown with no proof (no KB-JWT). Its facts still hold, but anyone with a copy could show it: who shows it is not proven.',
      other_holder: 'The proof is signed with the wrong key: not the holder key the issuer sealed in. Only the holder can show it.',
      other_checker: 'The proof names another checker. A proof made for one checker does not work at another.',
      old_nonce: 'The proof carries an older nonce, not the one this page gave for this check. A copied proof cannot be used again.',
      cancel: 'The issuer cancelled the key on its status list. Its seal and its proof still pass, but the status decides.',
      seal_revoked: 'The issuer\'s seal certificate was revoked before this check. A key is checked as of now and has no time stamp, so it is not valid.',
      expired: 'A year later, the key has passed its end date. Even with a fresh proof, the check stops there.',
    },
  },
  pt: {
    steps: {
      parse: 'Ler a chave e a sua prova',
      header: 'Encontrar o certificado do selo e a sua cadeia até à lista de emitentes',
      signature: 'Verificar o selo',
      revocation: 'Confirmar que o selo não foi revogado',
      disclosures: 'Confirmar cada dado mostrado contra o selo',
      claims: 'Confirmar os dados contra as regras da chave',
      listed_facts: 'Confirmar que o emitente está na lista para cada dado',
      type: 'Verificar o tipo de chave',
      time: 'Confirmar que está em vigor',
      status: 'Ler a lista de estado',
      holder: 'Confirmar quem a mostra (o KB-JWT)',
    },
    rule: 'Parte 1, {id}',
    how: 'Como verificámos (as linhas da Parte 1, cláusula 8.2)',
    json: 'Os dados que a verificação leu (JSON)',
    notReached: 'não alcançado',
    verdict: {
      valid: 'Chave de exemplo válida',
      validLine: 'Mostrada pelo seu titular a esta página, para esta verificação.',
      noProof: 'Dados válidos, titular não provado',
      noProofLine: 'Sem KB-JWT, qualquer pessoa com uma cópia da chave a pode mostrar.',
      cancelled: 'Não confie',
      cancelledLine: 'O emitente anulou esta chave na sua lista de estado.',
      notValid: 'Inválida',
    },
    failure: {
      bad_disclosure: 'Um dado mostrado não corresponde ao que o emitente selou.',
      bad_signature: 'O selo não corresponde: a chave foi alterada depois de selada.',
      bad_key_binding: 'A prova do titular é recusada.',
      seal_revoked: 'O selo do emitente foi revogado antes desta verificação.',
      out_of_time: 'A chave não está em vigor agora: a sua data de fim já passou.',
      other: '{d}.',
    },
    facts: {
      sealedBy: 'Selada por',
      proof: 'Prova do titular',
      proofOk: 'assinada pela sua chave de titular, para esta página e o seu nonce ✓',
      proofNone: 'nenhuma (sem KB-JWT)',
      proofBad: 'recusada ✗',
      proofNotReached: 'não alcançada',
      status: 'Estado',
      statusValid: 'válida',
      statusInvalid: 'anulada ✗',
      statusNotRead: 'não lido',
      title: 'O que a chave mostra',
      idsNote: 'Em Portugal, o número de IVA é o número fiscal com PT à frente. Em muitos países, são dois números diferentes. A chave de uma sociedade pode também mostrar o seu EUID, que contém o número da sociedade no registo. Um empresário em nome individual não tem EUID.',
      hidden: 'escondido',
      yes: 'sim',
      no: 'não',
      years: '{n} anos',
      labels: {
        name: 'Nome',
        tax_id: 'Número fiscal',
        vat_id: 'Número de IVA',
        country: 'País',
        legal_form: 'Forma jurídica',
        vat_number_valid: 'Número de IVA confirmado no VIES',
        activity_registered_at_least_years: 'Registada há pelo menos',
        tax_portal_access_proven: 'Acesso ao portal fiscal provado',
      },
      legalForm: { sole_trader: 'Empresário em nome individual', company: 'Sociedade', other_legal_person: 'Outra pessoa coletiva' },
    },
    lesson: {
      nothing: 'A empresa mostra só os dados que escolheu e assina uma prova para esta página com a sua chave de titular. Todos os passos passam.',
      change_fact: 'O dado {fact} foi alterado depois de a empresa o mostrar. O seu resumo já não corresponde a nenhum dos que o emitente selou, por isso a verificação recusa-o.',
      change_fact_clear: 'Nenhum dado foi escolhido, por isso foi alterado um dado que esta chave mostra em claro: {fact}. Está sob o selo do emitente, por isso o selo já não corresponde.',
      no_proof: 'A chave é mostrada sem prova (sem KB-JWT). Os seus dados continuam válidos, mas qualquer pessoa com uma cópia a podia mostrar: não está provado quem a mostra.',
      other_holder: 'A prova é assinada com a chave errada: não a chave de titular que o emitente selou. Só o titular a pode mostrar.',
      other_checker: 'A prova indica outro verificador. Uma prova feita para um verificador não serve noutro.',
      old_nonce: 'A prova traz um nonce antigo, não o que esta página deu para esta verificação. Uma prova copiada não pode ser usada outra vez.',
      cancel: 'O emitente anulou a chave na sua lista de estado. O selo e a prova continuam a passar, mas é o estado que decide.',
      seal_revoked: 'O certificado do selo do emitente foi revogado antes desta verificação. Uma chave é verificada no momento atual e não tem selo temporal, por isso não é válida.',
      expired: 'Um ano depois, a chave passou a sua data de fim. Mesmo com uma prova nova, a verificação para aí.',
    },
  },
  es: {
    steps: {
      parse: 'Leer la clave y su prueba',
      header: 'Encontrar el certificado del sello y su cadena hasta la lista de emisores',
      signature: 'Verificar el sello',
      revocation: 'Confirmar que el sello no se revocó',
      disclosures: 'Confirmar cada dato mostrado contra el sello',
      claims: 'Confirmar los datos contra las reglas de la clave',
      listed_facts: 'Confirmar que el emisor está en la lista para cada dato',
      type: 'Verificar el tipo de clave',
      time: 'Confirmar que está en vigor',
      status: 'Leer la lista de estado',
      holder: 'Confirmar quién la muestra (el KB-JWT)',
    },
    rule: 'Parte 1, {id}',
    how: 'Cómo lo verificamos (las filas de la Parte 1, cláusula 8.2)',
    json: 'Los datos que leyó la verificación (JSON)',
    notReached: 'no alcanzado',
    verdict: {
      valid: 'Clave de ejemplo válida',
      validLine: 'Mostrada por su titular a esta página, para esta verificación.',
      noProof: 'Datos válidos, titular no probado',
      noProofLine: 'Sin KB-JWT, cualquiera que tenga una copia de la clave puede mostrarla.',
      cancelled: 'No confíes',
      cancelledLine: 'El emisor anuló esta clave en su lista de estado.',
      notValid: 'No válida',
    },
    failure: {
      bad_disclosure: 'Un dato mostrado no coincide con lo que el emisor selló.',
      bad_signature: 'El sello no coincide: la clave se modificó después de sellarse.',
      bad_key_binding: 'La prueba del titular se rechaza.',
      seal_revoked: 'El sello del emisor se revocó antes de esta verificación.',
      out_of_time: 'La clave no está en vigor ahora: su fecha de fin ya pasó.',
      other: '{d}.',
    },
    facts: {
      sealedBy: 'Sellada por',
      proof: 'Prueba del titular',
      proofOk: 'firmada con su clave de titular, para esta página y su nonce ✓',
      proofNone: 'ninguna (sin KB-JWT)',
      proofBad: 'rechazada ✗',
      proofNotReached: 'no alcanzada',
      status: 'Estado',
      statusValid: 'válida',
      statusInvalid: 'anulada ✗',
      statusNotRead: 'no leído',
      title: 'Lo que muestra la clave',
      idsNote: 'En Portugal, el número de IVA es el número fiscal con PT delante. En muchos países son dos números distintos. La clave de una sociedad puede mostrar también su EUID, que contiene su número en el registro mercantil. Un empresario individual no tiene EUID.',
      hidden: 'oculto',
      yes: 'sí',
      no: 'no',
      years: '{n} años',
      labels: {
        name: 'Nombre',
        tax_id: 'Número fiscal',
        vat_id: 'Número de IVA',
        country: 'País',
        legal_form: 'Forma jurídica',
        vat_number_valid: 'Número de IVA confirmado en VIES',
        activity_registered_at_least_years: 'Registrada desde hace al menos',
        tax_portal_access_proven: 'Acceso al portal fiscal probado',
      },
      legalForm: { sole_trader: 'Empresario individual', company: 'Sociedad', other_legal_person: 'Otra persona jurídica' },
    },
    lesson: {
      nothing: 'La empresa muestra solo los datos que eligió y firma una prueba para esta página con su clave de titular. Todos los pasos se superan.',
      change_fact: 'El dato {fact} se modificó después de que la empresa lo mostrara. Su resumen ya no coincide con ninguno de los que el emisor selló, por eso la verificación lo rechaza.',
      change_fact_clear: 'No se eligió ningún dato, así que se modificó un dato que esta clave muestra en claro: {fact}. Está bajo el sello del emisor, por eso el sello ya no coincide.',
      no_proof: 'La clave se muestra sin prueba (sin KB-JWT). Sus datos siguen siendo válidos, pero cualquiera con una copia podría mostrarla: no está probado quién la muestra.',
      other_holder: 'La prueba está firmada con la clave equivocada: no la clave de titular que el emisor selló. Solo el titular puede mostrarla.',
      other_checker: 'La prueba indica otro verificador. Una prueba hecha para un verificador no sirve en otro.',
      old_nonce: 'La prueba lleva un nonce antiguo, no el que esta página dio para esta verificación. Una prueba copiada no se puede usar otra vez.',
      cancel: 'El emisor anuló la clave en su lista de estado. El sello y la prueba siguen superándose, pero decide el estado.',
      seal_revoked: 'El certificado del sello del emisor se revocó antes de esta verificación. Una clave se verifica en el momento actual y no tiene sello de tiempo, por eso no es válida.',
      expired: 'Un año después, la clave pasó su fecha de fin. Incluso con una prueba nueva, la verificación se detiene ahí.',
    },
  },
};

/** The card's word for a key fact's value: a legal form by its code, a band of years, yes or no, or the text itself. */
export function keyFactValueOf(W: KeyTryWords, fact: KeyCardFact, value: unknown): string {
  if (fact === 'legal_form' && typeof value === 'string' && value in W.facts.legalForm) return W.facts.legalForm[value as keyof KeyTryWords['facts']['legalForm']];
  if (fact === 'activity_registered_at_least_years' && typeof value === 'number') return fillWord(W.facts.years, { n: String(value) });
  if (typeof value === 'boolean') return value ? W.facts.yes : W.facts.no;
  return String(value);
}
