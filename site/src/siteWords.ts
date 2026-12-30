/**
 * Every word of the landing page's script, in English, Portuguese (pt-PT) and Spanish (es): the checker's answers, "Try a
 * part" and the lock in the header. The words of the page itself are in pageWords.ts, which the script never loads, so a
 * visitor gets no word twice. `{d}`, `{at}`, `{name}`, `{tsa}` and `{list}` are filled where a word is used.
 *
 * The specification itself is in English only: the Portuguese and Spanish pages say so, and that they translate its
 * summary. Terms follow each language's text of eIDAS (Regulation (EU) No 910/2014): selo / sello, selo temporal /
 * sello de tiempo, carteira / cartera.
 */
import type { StepId } from '@openbusinesstrust/checker';
import type { ReceiptBreak } from './tryFlow.js';

export const SITE_LANGS = ['en', 'pt', 'es'] as const;
export type SiteLang = (typeof SITE_LANGS)[number];

export interface FlowWords {
  /** The locale the receipt view writes money and dates in, and the one the answer's times use. */
  viewLocale: string;
  dateLocale: string;
  problems: { empty: string; unreadable: string; noReceipt: string; https: string; notReceipt: string; stopped: string; tooLarge: string };
  exampleAuthority: string;
  steps: Record<StepId, string>;
  failure: Record<string, string>;
  failureDefault: string;
  notRun: Partial<Record<StepId, string>>;
  /** A step that did not pass for a reason of its own, by its code (a status list whose seal was revoked or not checked). */
  notRunCode: Partial<Record<'list_seal_revoked' | 'list_seal_not_checked' | 'list_expired' | 'list_not_yet' | 'gobl_unconfirmed' | 'seal_expired' | 'revoked_time_unproven', string>>;
  verdict: {
    validExample: string; validExampleLine: string; valid: string; validLine: string; validIncomplete: string; validIncompleteLine: string; unknownIssuer: string; unknownIssuerLine: string;
    statusUnknown: string; notValid: string; couldNotCheck: string;
    /** `do_not_rely` with the `revocation` step `revoked_time_unproven` (Part 3 OBT-RCP-10-07): revoked after the time the receipt states, and no time stamp shows it sealed before. */
    sealRevokedLater: string; sealRevokedLaterLine: string;
    /** `do_not_rely` with the `header` step `seal_expired` (Part 3 OBT-RCP-10-04): the seal has expired, and no time stamp says when it sealed. */
    sealExpiredSince: string; sealExpiredSinceLine: string;
  };
  facts: {
    sealedBy: string; noOrgName: string; chain: string; chainTo: string; chainNone: string; stamp: string; stampAt: string;
    stampUnknownTsa: string; stampUnsupported: string; stampExpired: string; stampRevoked: string; stampNotChecked: string; stampNotYet: string; stampUnreachable: string; stampNone: string; stampNoneShort: string; stampNoneTry: string; docNoneTry: string;
    status: string; statusList: string; statusNotRead: string; statusListSealRevoked: string; statusListSealNotChecked: string; statusListExpired: string; statusListNotYet: string; doc: string; docSame: string; docOther: string; docGoblUnconfirmed: string; docNone: string;
  };
  render: { notChecked: string; unknownIssuerSays: string; how: string; json: string; nothingYet: string; notReached: string; rule: string };
  /** "Try a part", the receipt tab (tryFlow.ts): what each break shows, said under the answer. `{fact}` is the fact's name. */
  tryLesson: Record<ReceiptBreak, string>;
  /** The lock in the header (lockFlow.ts): why a check said no, and the button that puts it right. */
  lock: Record<'key' | 'permit' | 'receipt', string> & {
    /** A gate that is shut for a reason the visitor did not make. */
    other: string; fix: string; sum: string; changedSum: string;
    /** What a screen reader hears at the end. */
    paid: string; refused: string;
  };
  /** The line that stands for a run of steps in an answer's list (stepsView.ts): `{n}` steps. */
  fold: { passed: string; other: string };
  busy: { checking: string; check: string };
  engines: { noneTitle: string; noneText: string };
}

export interface SiteWords {
  /** The page's language tag (html lang, hreflang) and its address on the site. */
  htmlLang: string;
  path: string;
  /** The name of the language, in that language, for the switch in the top bar. */
  name: string;
  flow: FlowWords;
}

const en: SiteWords = {
  htmlLang: 'en',
  path: '/',
  name: 'English',
  flow: {
    viewLocale: 'en-US',
    dateLocale: 'en-GB',
    problems: {
      empty: 'Paste a receipt or its address first.',
      unreadable: 'The address could not be read: {d}.',
      noReceipt: 'The address did not answer with a receipt.',
      https: 'A receipt address starts with https://.',
      notReceipt: 'This is not a receipt. A receipt starts with eyJ and ends with ~.',
      stopped: 'The check stopped: {d}.',
      tooLarge: '{name} is larger than 50 MB.',
    },
    exampleAuthority: 'the example authority (not real)',
    steps: {
      parse: 'Read the receipt',
      header: "Find the seal's certificate and its chain to the issuer list",
      signature: 'Check the seal',
      timestamp: 'Check the time stamp',
      revocation: 'Check the seal was not revoked',
      disclosures: 'Check each disclosed detail against the seal',
      claims: 'Check the details against the receipt rules',
      type: 'Check the receipt type',
      time: 'Check it is in force',
      status: 'Read the status list',
      binding: 'Compare with your document',
    },
    failure: {
      malformed: 'This is not a receipt. A receipt starts with eyJ and ends with ~.',
      key_binding: 'This receipt carries a key binding. An OBT receipt never has one.',
      bad_header: 'Its header is not the header of an OBT receipt.',
      bad_certificate: 'A certificate in it cannot be read.',
      bad_chain: 'Its certificate chain is not allowed: {d}.',
      bad_signature: 'The seal does not match. Someone changed this receipt after it was sealed. Ask the seller for a new one.',
      iss_not_bound: 'It names another issuer than its certificate does.',
      bad_disclosure: 'A detail in it does not match its seal.',
      bad_claims: 'Its details break the receipt rules: {d}.',
      bad_type: 'It is not a receipt type this checker knows.',
      out_of_time: 'It is not in force now.',
      no_status: 'It names no status list.',
      bad_status_list: 'Its status list cannot be trusted: {d}.',
      other_document: 'This receipt is for another document.',
      gobl_rules_off: "The GOBL envelope switches off GOBL's own checks.",
      einvoice_mismatch: 'The e-invoice has the hash the receipt names, but not what the receipt says about it: {d}.',
      xml_unreadable: 'This checker cannot read the file as an e-invoice: {d}.',
      bad_timestamp: 'Its time stamp is not valid: {d}.',
      seal_revoked: 'Its seal was revoked before the time it is checked at (its time stamp, or now when it has none). Ask the seller for a new receipt.',
    },
    failureDefault: '{d}.',
    notRun: {
      status: 'the status (the status list could not be read)',
      binding: 'your document (drop the invoice to compare)',
      claims: 'the receipt rules',
      type: 'the receipt type',
      revocation: "whether the seal was revoked (its authority's revocation list could not be read)",
    },
    notRunCode: {
      list_seal_revoked: 'the status (the seal that signed the status list was revoked, so its answer is not used)',
      list_seal_not_checked: 'the status (whether the seal that signed the status list was revoked could not be read)',
      list_expired: 'the status (the issuer\'s status list is out of date)',
      list_not_yet: 'the status (the issuer\'s status list is dated in the future)',
      seal_expired: 'when it was sealed (its seal has expired since: give the receipt\'s time stamp, and its revocation is checked at that time)',
      revoked_time_unproven: 'when it was sealed (its seal was revoked after the time the receipt states: give the receipt\'s time stamp)',
      gobl_unconfirmed: 'the content of your document (it names this receipt, but its body is not confirmed here)',
    },
    verdict: {
      validExample: 'Valid example',
      validExampleLine: 'Checked against the example authority, as of {at}. A real receipt is checked against the OBT issuer list.',
      valid: 'Valid',
      validLine: 'The seal, its certificate chain, the details and the status all check out.',
      validIncomplete: 'Not fully checked',
      validIncompleteLine: 'The seal, its certificate chain and the details check out, but some checks could not be made (below). Do not rely on it until they are.',
      unknownIssuer: 'Signed by an unknown issuer',
      unknownIssuerLine: 'The seal checks out, but its issuer is not on the OBT issuer list. Do not rely on it as an OBT receipt.',
      statusUnknown: 'Status unknown',
      notValid: 'Not valid',
      couldNotCheck: 'It could not be checked.',
      sealRevokedLater: 'Seal revoked since',
      sealExpiredSince: 'Seal expired since',
      sealExpiredSinceLine: 'The seal\'s certificate has expired since. Only a trusted time stamp shows that it was sealed while the certificate was valid: give the receipt\'s time stamp. Do not rely on it until then.',
      sealRevokedLaterLine: 'The seal\'s certificate was revoked after the time this receipt states. Only a trusted time stamp shows that it was sealed before: give the receipt\'s time stamp. Do not rely on it until then.',
    },
    facts: {
      sealedBy: 'Sealed by',
      noOrgName: 'a certificate with no organisation name',
      chain: 'Chain',
      chainTo: 'to {name}',
      chainNone: 'to no issuer on the OBT issuer list',
      stamp: 'Time stamp',
      stampAt: '{at}, by {tsa} ✓ (the chain is checked at that time)',
      stampUnknownTsa: 'by an authority not on the time-stamp list: not relied on, the chain is checked now',
      stampUnsupported: 'in a form this checker does not read: not relied on, the chain is checked now',
      stampExpired: 'by an authority whose certificate has ended since: not relied on without a newer (archive) time stamp, the chain is checked now',
      stampRevoked: 'by an authority whose certificate was revoked: not relied on, the chain is checked now',
      stampNotChecked: 'by an authority whose certificate could not be checked for revocation: not relied on, the chain is checked now',
      stampNotYet: 'not there yet: the issuer gets the time stamp after it seals the receipt',
      stampUnreachable: "could not be fetched from the receipt's address",
      stampNone: "none given: paste the receipt's address, or drop its .tsr file",
      stampNoneShort: 'none',
      stampNoneTry: 'not given: the chain is checked at the time of the check',
      docNoneTry: 'not given',
      status: 'Status',
      statusList: ', list of {at}',
      statusNotRead: 'not read: the status list could not be fetched',
      statusListSealRevoked: 'not used: the seal that signed the status list was revoked',
      statusListSealNotChecked: 'read, but whether the seal that signed it was revoked is not known',
      statusListExpired: 'not read: the issuer\'s status list is out of date',
      statusListNotYet: 'not read: the issuer\'s status list is dated in the future',
      doc: 'Your document',
      docSame: '{name}the same document ✓',
      docOther: '{name}another document ✗',
      docGoblUnconfirmed: '{name}names this receipt; its body is not confirmed here',
      docNone: 'not given: drop the invoice to compare',
    },
    render: {
      notChecked: 'Not checked: {list}.',
      unknownIssuerSays: 'What it says (from an unknown issuer)',
      how: 'How we checked (the steps of Part 3, clause 8.2)',
      json: 'The disclosed details (JSON)',
      nothingYet: 'Nothing checked yet',
      notReached: 'not reached',
      rule: 'Part 3, clause 8.2, step {n}',
    },
    tryLesson: {
      nothing: 'Nothing changed: every step that applies passes. With no invoice in hand, step 9 is left out. This is the receipt as its issuer sealed it.',
      change_fact: 'The fact {fact} was changed after the seal. Its digest no longer matches any that the issuer signed, so the check refuses it.',
      hide_fact: 'The fact {fact} was left out: it is gone from the disclosed details below. That is allowed: whoever has the receipt chooses what to show, and each fact shown is still the one the issuer sealed.',
      change_signature: 'One bit of the signature was changed. The signature no longer verifies with the issuer\'s key, so the check refuses it.',
      cancel: 'The issuer marked the invoice cancelled on its status list. The receipt is sound, but do not rely on it.',
      later: 'A day later, the example\'s status list has expired. The check does not read the status, so do not rely on the receipt until a current list is read.',
      no_stamp: 'Without its time stamp, the chain is checked at the time of the check, and the answer says so. Once the seal\'s certificate has expired or is revoked, only a time stamp shows that the seal was made before: without one, such a receipt can no longer be checked in full.',
      other_document: 'The invoice in hand is not the one the receipt names: its digest is different.',
    },
    lock: {
      key: 'Its key was cancelled.', permit: 'It may not issue invoices.', receipt: 'The receipt says €1,000.',
      other: 'This check did not say yes.', fix: 'Fix it', sum: '€1,000', changedSum: '€9,000',
      paid: 'Paid. All three gates are open.', refused: 'Not paid. One gate stays shut.',
    },
    fold: { passed: '{n} more checks passed', other: '{n} more checks' },
    busy: { checking: 'Checking…', check: 'Check' },
    engines: {
      noneTitle: 'No engine is listed yet',
      noneText: 'Run the tests on your engine: the package and its README are published with the public repository. A pull request lists your engine version with its signed report.',
    },
  },
};

const pt: SiteWords = {
  htmlLang: 'pt-PT',
  path: '/pt/',
  name: 'Português',
  flow: {
    viewLocale: 'pt-PT',
    dateLocale: 'pt-PT',
    problems: {
      empty: 'Cole primeiro um comprovativo ou o seu endereço.',
      unreadable: 'Não foi possível ler o endereço: {d}.',
      noReceipt: 'O endereço não respondeu com um comprovativo.',
      https: 'O endereço de um comprovativo começa por https://.',
      notReceipt: 'Isto não é um comprovativo. Um comprovativo começa por eyJ e termina em ~.',
      stopped: 'A verificação parou: {d}.',
      tooLarge: '{name} tem mais de 50 MB.',
    },
    // After "até" (the chain row): até + a = até à.
    exampleAuthority: 'à autoridade de exemplo (não é real)',
    steps: {
      parse: 'Ler o comprovativo',
      header: 'Encontrar o certificado do selo e a sua cadeia até à lista de emitentes',
      signature: 'Verificar o selo',
      timestamp: 'Verificar o selo temporal',
      revocation: 'Confirmar que o selo não foi revogado',
      disclosures: 'Confirmar cada dado mostrado contra o selo',
      claims: 'Confirmar os dados contra as regras do comprovativo',
      type: 'Verificar o tipo de comprovativo',
      time: 'Confirmar que está em vigor',
      status: 'Ler a lista de estado',
      binding: 'Comparar com o seu documento',
    },
    failure: {
      malformed: 'Isto não é um comprovativo. Um comprovativo começa por eyJ e termina em ~.',
      key_binding: 'Este comprovativo traz uma ligação de chave. Um comprovativo OBT nunca a tem.',
      bad_header: 'O seu cabeçalho não é o de um comprovativo OBT.',
      bad_certificate: 'Não é possível ler um certificado que contém.',
      bad_chain: 'A sua cadeia de certificados não é permitida: {d}.',
      bad_signature: 'O selo não corresponde. Alguém alterou este comprovativo depois de selado. Peça um novo ao vendedor.',
      iss_not_bound: 'Nomeia um emitente diferente do que consta do seu certificado.',
      bad_disclosure: 'Um dado que contém não corresponde ao seu selo.',
      bad_claims: 'Os seus dados violam as regras do comprovativo: {d}.',
      bad_type: 'Não é um tipo de comprovativo que este verificador conheça.',
      out_of_time: 'Não está em vigor agora.',
      no_status: 'Não nomeia nenhuma lista de estado.',
      bad_status_list: 'Não é possível confiar na sua lista de estado: {d}.',
      other_document: 'Este comprovativo é de outro documento.',
      gobl_rules_off: 'O envelope GOBL desliga as próprias verificações do GOBL.',
      einvoice_mismatch: 'A fatura eletrónica tem o hash que o comprovativo nomeia, mas não o que o comprovativo diz dela: {d}.',
      xml_unreadable: 'Este verificador não consegue ler o ficheiro como fatura eletrónica: {d}.',
      bad_timestamp: 'O seu selo temporal não é válido: {d}.',
      seal_revoked: 'O seu selo foi revogado antes do momento em que é verificado (o do seu selo temporal, ou agora quando não o tem). Peça um novo comprovativo ao vendedor.',
    },
    failureDefault: '{d}.',
    notRun: {
      status: 'o estado (não foi possível ler a lista de estado)',
      binding: 'o seu documento (largue a fatura para comparar)',
      claims: 'as regras do comprovativo',
      type: 'o tipo de comprovativo',
      revocation: 'se o selo foi revogado (não foi possível ler a lista de revogação da sua autoridade)',
    },
    notRunCode: {
      list_seal_revoked: 'o estado (o selo que assinou a lista de estado foi revogado, por isso a sua resposta não é usada)',
      list_seal_not_checked: 'o estado (não foi possível ler se o selo que assinou a lista de estado foi revogado)',
      list_expired: 'o estado (a lista de estado do emitente está desatualizada)',
      list_not_yet: 'o estado (a lista de estado do emitente tem uma data futura)',
      seal_expired: 'quando foi selado (o seu selo expirou entretanto: junte o selo temporal do comprovativo, e a revogação é verificada nesse momento)',
      revoked_time_unproven: 'quando foi selado (o seu selo foi revogado depois da hora que o comprovativo indica: junte o selo temporal do comprovativo)',
      gobl_unconfirmed: 'o conteúdo do seu documento (nomeia este comprovativo, mas o corpo não é confirmado aqui)',
    },
    verdict: {
      validExample: 'Exemplo válido',
      validExampleLine: 'Verificado contra a autoridade de exemplo, em {at}. Um comprovativo real é verificado contra a lista de emitentes OBT.',
      valid: 'Válido',
      validLine: 'O selo, a sua cadeia de certificados, os dados e o estado confirmam-se todos.',
      validIncomplete: 'Verificação incompleta',
      validIncompleteLine: 'O selo, a sua cadeia de certificados e os dados confirmam-se, mas algumas verificações não puderam ser feitas (abaixo). Não confie nele até serem feitas.',
      unknownIssuer: 'Assinado por um emitente desconhecido',
      unknownIssuerLine: 'O selo confirma-se, mas o seu emitente não está na lista de emitentes OBT. Não confie nele como comprovativo OBT.',
      statusUnknown: 'Estado desconhecido',
      notValid: 'Inválido',
      couldNotCheck: 'Não foi possível verificá-lo.',
      sealRevokedLater: 'Selo revogado entretanto',
      sealExpiredSince: 'Selo expirado entretanto',
      sealExpiredSinceLine: 'O certificado do selo expirou entretanto. Só um selo temporal de confiança mostra que foi selado enquanto o certificado era válido: junte o selo temporal do comprovativo. Não confie nele até lá.',
      sealRevokedLaterLine: 'O certificado do selo foi revogado depois da hora que este comprovativo indica. Só um selo temporal de confiança mostra que foi selado antes: junte o selo temporal do comprovativo. Não confie nele até lá.',
    },
    facts: {
      sealedBy: 'Selado por',
      noOrgName: 'um certificado sem nome de organização',
      chain: 'Cadeia',
      chainTo: 'até {name}',
      chainNone: 'até nenhum emitente da lista de emitentes OBT',
      stamp: 'Selo temporal',
      stampAt: '{at}, por {tsa} ✓ (a cadeia é verificada nesse momento)',
      stampUnknownTsa: 'por uma autoridade fora da lista de selos temporais: não é tido em conta, a cadeia é verificada agora',
      stampUnsupported: 'numa forma que este verificador não lê: não é tido em conta, a cadeia é verificada agora',
      stampExpired: 'por uma autoridade cujo certificado terminou entretanto: não é tido em conta sem um selo temporal mais recente (de arquivo), a cadeia é verificada agora',
      stampRevoked: 'por uma autoridade cujo certificado foi revogado: não é tido em conta, a cadeia é verificada agora',
      stampNotChecked: 'por uma autoridade da qual não foi possível verificar se o certificado foi revogado: não é tido em conta, a cadeia é verificada agora',
      stampNotYet: 'ainda não existe: o emitente obtém o selo temporal depois de selar o comprovativo',
      stampUnreachable: 'não foi possível obtê-lo do endereço do comprovativo',
      stampNone: 'nenhum: cole o endereço do comprovativo, ou largue o seu ficheiro .tsr',
      stampNoneShort: 'nenhum',
      stampNoneTry: 'não indicado: a cadeia é verificada no momento da verificação',
      docNoneTry: 'não indicado',
      status: 'Estado',
      statusList: ', lista de {at}',
      statusNotRead: 'não lido: não foi possível obter a lista de estado',
      statusListSealRevoked: 'não usado: o selo que assinou a lista de estado foi revogado',
      statusListSealNotChecked: 'lido, mas não se sabe se o selo que a assinou foi revogado',
      statusListExpired: 'não lido: a lista de estado do emitente está desatualizada',
      statusListNotYet: 'não lido: a lista de estado do emitente tem uma data futura',
      doc: 'O seu documento',
      docSame: '{name}o mesmo documento ✓',
      docOther: '{name}outro documento ✗',
      docGoblUnconfirmed: '{name}nomeia este comprovativo; o seu conteúdo não é confirmado aqui',
      docNone: 'não indicado: largue a fatura para comparar',
    },
    render: {
      notChecked: 'Não verificado: {list}.',
      unknownIssuerSays: 'O que diz (de um emitente desconhecido)',
      how: 'Como verificámos (os passos da Parte 3, cláusula 8.2)',
      json: 'Os dados mostrados (JSON)',
      nothingYet: 'Nada verificado ainda',
      notReached: 'não alcançado',
      rule: 'Parte 3, cláusula 8.2, passo {n}',
    },
    tryLesson: {
      nothing: 'Nada mudou: todos os passos que se aplicam passam. Sem fatura em mãos, o passo 9 fica de fora. Este é o comprovativo tal como o emitente o selou.',
      change_fact: 'O dado {fact} foi alterado depois do selo. O seu resumo já não corresponde a nenhum dos que o emitente assinou, por isso a verificação recusa-o.',
      hide_fact: 'O dado {fact} foi omitido: já não está nos dados mostrados abaixo. É permitido: quem tem o comprovativo escolhe o que mostra, e cada dado mostrado continua a ser o que o emitente selou.',
      change_signature: 'Um bit da assinatura foi alterado. A assinatura já não é válida com a chave do emitente, por isso a verificação recusa-a.',
      cancel: 'O emitente marcou a fatura como anulada na sua lista de estado. O comprovativo está íntegro, mas não confie nele.',
      later: 'Um dia depois, a lista de estado do exemplo expirou. A verificação não lê o estado, por isso não confie no comprovativo até ser lida uma lista atual.',
      no_stamp: 'Sem o selo temporal, a cadeia é verificada no momento da verificação, e a resposta di-lo. Quando o certificado do selo tiver expirado ou for revogado, só um selo temporal mostra que o selo foi feito antes: sem ele, um comprovativo assim já não pode ser verificado por completo.',
      other_document: 'A fatura em mãos não é a que o comprovativo indica: o seu resumo é diferente.',
    },
    lock: {
      key: 'A sua chave foi anulada.', permit: 'Não pode emitir faturas.', receipt: 'O comprovativo diz 1000 €.',
      other: 'Esta verificação não disse que sim.', fix: 'Repor', sum: '1000 €', changedSum: '9000 €',
      paid: 'Pago. As três portas estão abertas.', refused: 'Não pago. Uma porta continua fechada.',
    },
    fold: { passed: 'Mais {n} verificações passaram', other: 'Mais {n} verificações' },
    busy: { checking: 'A verificar…', check: 'Verificar' },
    engines: {
      noneTitle: 'Ainda nenhum motor na lista',
      noneText: 'Corra os testes no seu motor: o pacote e o seu README são publicados com o repositório público. Um pull request põe na lista a versão do seu motor com o relatório assinado.',
    },
  },
};

const es: SiteWords = {
  htmlLang: 'es',
  path: '/es/',
  name: 'Español',
  flow: {
    viewLocale: 'es-ES',
    dateLocale: 'es-ES',
    problems: {
      empty: 'Pega primero un comprobante o su dirección.',
      unreadable: 'No se pudo leer la dirección: {d}.',
      noReceipt: 'La dirección no respondió con un comprobante.',
      https: 'La dirección de un comprobante empieza por https://.',
      notReceipt: 'Esto no es un comprobante. Un comprobante empieza por eyJ y termina en ~.',
      stopped: 'La verificación se detuvo: {d}.',
      tooLarge: '{name} ocupa más de 50 MB.',
    },
    exampleAuthority: 'la autoridad de ejemplo (no es real)',
    steps: {
      parse: 'Leer el comprobante',
      header: 'Encontrar el certificado del sello y su cadena hasta la lista de emisores',
      signature: 'Verificar el sello',
      timestamp: 'Verificar el sello de tiempo',
      revocation: 'Confirmar que el sello no se revocó',
      disclosures: 'Confirmar cada dato mostrado contra el sello',
      claims: 'Confirmar los datos contra las reglas del comprobante',
      type: 'Verificar el tipo de comprobante',
      time: 'Confirmar que está en vigor',
      status: 'Leer la lista de estado',
      binding: 'Comparar con tu documento',
    },
    failure: {
      malformed: 'Esto no es un comprobante. Un comprobante empieza por eyJ y termina en ~.',
      key_binding: 'Este comprobante lleva un vínculo de clave. Un comprobante OBT nunca lo tiene.',
      bad_header: 'Su cabecera no es la de un comprobante OBT.',
      bad_certificate: 'No se puede leer un certificado que contiene.',
      bad_chain: 'Su cadena de certificados no está permitida: {d}.',
      bad_signature: 'El sello no coincide. Alguien cambió este comprobante después de sellarlo. Pide uno nuevo al vendedor.',
      iss_not_bound: 'Nombra a un emisor distinto del de su certificado.',
      bad_disclosure: 'Un dato que contiene no coincide con su sello.',
      bad_claims: 'Sus datos incumplen las reglas del comprobante: {d}.',
      bad_type: 'No es un tipo de comprobante que este verificador conozca.',
      out_of_time: 'No está en vigor ahora.',
      no_status: 'No nombra ninguna lista de estado.',
      bad_status_list: 'No se puede confiar en su lista de estado: {d}.',
      other_document: 'Este comprobante es de otro documento.',
      gobl_rules_off: 'El sobre GOBL desactiva las comprobaciones propias de GOBL.',
      einvoice_mismatch: 'La factura electrónica tiene el hash que nombra el comprobante, pero no lo que el comprobante dice de ella: {d}.',
      xml_unreadable: 'Este verificador no puede leer el archivo como factura electrónica: {d}.',
      bad_timestamp: 'Su sello de tiempo no es válido: {d}.',
      seal_revoked: 'Su sello se revocó antes del momento en que se verifica (el de su sello de tiempo, o ahora si no lo tiene). Pide un comprobante nuevo al vendedor.',
    },
    failureDefault: '{d}.',
    notRun: {
      status: 'el estado (no se pudo leer la lista de estado)',
      binding: 'tu documento (suelta la factura para comparar)',
      claims: 'las reglas del comprobante',
      type: 'el tipo de comprobante',
      revocation: 'si el sello se revocó (no se pudo leer la lista de revocación de su autoridad)',
    },
    notRunCode: {
      list_seal_revoked: 'el estado (el sello que firmó la lista de estado fue revocado, así que su respuesta no se usa)',
      list_seal_not_checked: 'el estado (no se pudo leer si el sello que firmó la lista de estado fue revocado)',
      list_expired: 'el estado (la lista de estado del emisor está desactualizada)',
      list_not_yet: 'el estado (la lista de estado del emisor tiene una fecha futura)',
      seal_expired: 'cuándo se selló (su sello ha caducado desde entonces: aporta el sello de tiempo del comprobante, y su revocación se comprueba en ese momento)',
      revoked_time_unproven: 'cuándo se selló (su sello fue revocado después de la hora que indica el comprobante: aporta el sello de tiempo del comprobante)',
      gobl_unconfirmed: 'el contenido de tu documento (nombra este comprobante, pero su cuerpo no se confirma aquí)',
    },
    verdict: {
      validExample: 'Ejemplo válido',
      validExampleLine: 'Verificado contra la autoridad de ejemplo, a fecha de {at}. Un comprobante real se verifica contra la lista de emisores OBT.',
      valid: 'Válido',
      validLine: 'El sello, su cadena de certificados, los datos y el estado se confirman todos.',
      validIncomplete: 'Verificación incompleta',
      validIncompleteLine: 'El sello, su cadena de certificados y los datos se confirman, pero algunas verificaciones no se pudieron hacer (abajo). No confíes en él hasta que se hagan.',
      unknownIssuer: 'Firmado por un emisor desconocido',
      unknownIssuerLine: 'El sello se confirma, pero su emisor no está en la lista de emisores OBT. No confíes en él como comprobante OBT.',
      statusUnknown: 'Estado desconocido',
      notValid: 'No válido',
      couldNotCheck: 'No se pudo verificar.',
      sealRevokedLater: 'Sello revocado después',
      sealExpiredSince: 'Sello caducado desde entonces',
      sealExpiredSinceLine: 'El certificado del sello ha caducado desde entonces. Solo un sello de tiempo de confianza muestra que se selló mientras el certificado era válido: aporta el sello de tiempo del comprobante. No confíes en él hasta entonces.',
      sealRevokedLaterLine: 'El certificado del sello fue revocado después de la hora que indica este comprobante. Solo un sello de tiempo de confianza muestra que se selló antes: aporta el sello de tiempo del comprobante. No confíes en él hasta entonces.',
    },
    facts: {
      sealedBy: 'Sellado por',
      noOrgName: 'un certificado sin nombre de organización',
      chain: 'Cadena',
      chainTo: 'hasta {name}',
      chainNone: 'hasta ningún emisor de la lista de emisores OBT',
      stamp: 'Sello de tiempo',
      stampAt: '{at}, por {tsa} ✓ (la cadena se verifica en ese momento)',
      stampUnknownTsa: 'por una autoridad fuera de la lista de sellos de tiempo: no se tiene en cuenta, la cadena se verifica ahora',
      stampUnsupported: 'en una forma que este verificador no lee: no se tiene en cuenta, la cadena se verifica ahora',
      stampExpired: 'por una autoridad cuyo certificado ha terminado desde entonces: no se tiene en cuenta sin un sello de tiempo más reciente (de archivo), la cadena se verifica ahora',
      stampRevoked: 'por una autoridad cuyo certificado fue revocado: no se tiene en cuenta, la cadena se verifica ahora',
      stampNotChecked: 'por una autoridad de la que no se pudo comprobar si su certificado fue revocado: no se tiene en cuenta, la cadena se verifica ahora',
      stampNotYet: 'aún no existe: el emisor obtiene el sello de tiempo después de sellar el comprobante',
      stampUnreachable: 'no se pudo obtener de la dirección del comprobante',
      stampNone: 'ninguno: pega la dirección del comprobante, o suelta su archivo .tsr',
      stampNoneShort: 'ninguno',
      stampNoneTry: 'no indicado: la cadena se verifica en el momento de la verificación',
      docNoneTry: 'no indicado',
      status: 'Estado',
      statusList: ', lista de {at}',
      statusNotRead: 'no leído: no se pudo obtener la lista de estado',
      statusListSealRevoked: 'no usado: el sello que firmó la lista de estado fue revocado',
      statusListSealNotChecked: 'leído, pero no se sabe si el sello que la firmó fue revocado',
      statusListExpired: 'no leído: la lista de estado del emisor está desactualizada',
      statusListNotYet: 'no leído: la lista de estado del emisor tiene una fecha futura',
      doc: 'Tu documento',
      docSame: '{name}el mismo documento ✓',
      docOther: '{name}otro documento ✗',
      docGoblUnconfirmed: '{name}nombra este comprobante; su contenido no se confirma aquí',
      docNone: 'no indicado: suelta la factura para comparar',
    },
    render: {
      notChecked: 'No verificado: {list}.',
      unknownIssuerSays: 'Lo que dice (de un emisor desconocido)',
      how: 'Cómo lo verificamos (los pasos de la Parte 3, cláusula 8.2)',
      json: 'Los datos mostrados (JSON)',
      nothingYet: 'Nada verificado aún',
      notReached: 'no alcanzado',
      rule: 'Parte 3, cláusula 8.2, paso {n}',
    },
    tryLesson: {
      nothing: 'Nada ha cambiado: todos los pasos que se aplican se superan. Sin factura en mano, el paso 9 queda fuera. Este es el comprobante tal como el emisor lo selló.',
      change_fact: 'El dato {fact} se modificó después del sello. Su resumen ya no coincide con ninguno de los que el emisor firmó, por eso la verificación lo rechaza.',
      hide_fact: 'El dato {fact} se omitió: ya no está en los datos mostrados abajo. Está permitido: quien tiene el comprobante elige qué muestra, y cada dato mostrado sigue siendo el que el emisor selló.',
      change_signature: 'Se cambió un bit de la firma. La firma ya no es válida con la clave del emisor, por eso la verificación la rechaza.',
      cancel: 'El emisor marcó la factura como anulada en su lista de estado. El comprobante está íntegro, pero no confíes en él.',
      later: 'Un día después, la lista de estado del ejemplo ha caducado. La verificación no lee el estado, por eso no confíes en el comprobante hasta que se lea una lista vigente.',
      no_stamp: 'Sin su sello de tiempo, la cadena se verifica en el momento de la verificación, y la respuesta lo dice. Cuando el certificado del sello haya caducado o se revoque, solo un sello de tiempo muestra que el sello se hizo antes: sin él, un comprobante así ya no puede verificarse por completo.',
      other_document: 'La factura en mano no es la que indica el comprobante: su resumen es distinto.',
    },
    lock: {
      key: 'Su clave fue anulada.', permit: 'No puede emitir facturas.', receipt: 'El comprobante dice 1000 €.',
      other: 'Esta verificación no dijo que sí.', fix: 'Arreglar', sum: '1000 €', changedSum: '9000 €',
      paid: 'Pagado. Las tres puertas están abiertas.', refused: 'No pagado. Una puerta sigue cerrada.',
    },
    fold: { passed: '{n} verificaciones más, superadas', other: '{n} verificaciones más' },
    busy: { checking: 'Verificando…', check: 'Verificar' },
    engines: {
      noneTitle: 'Aún no hay ningún motor en la lista',
      noneText: 'Ejecuta las pruebas en tu motor: el paquete y su README se publican con el repositorio público. Un pull request añade a la lista la versión de tu motor con su informe firmado.',
    },
  },
};

export const SITE_WORDS: Record<SiteLang, SiteWords> = { en, pt, es };

/** A reader of words from one list: the word of a key, and the key itself where the list has none (an own member only). */
export const wordsFrom = (list: Readonly<Record<string, string>>): (words: string) => string => (words) => (Object.hasOwn(list, words) ? list[words] : words);

/** One word with its slots filled: `fill('to {name} ✓', { name })`. A slot with no value stays as it is. */
export function fillWord(word: string, values: Record<string, string>): string {
  return word.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? values[k] : m));
}
