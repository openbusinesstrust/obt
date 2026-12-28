/**
 * The words of "Try a part", the audit tab (tryAuditFlow.ts): the answer card of a mandate replay (OBT Part 2 clause
 * 11.3) and what each break shows, in English, Portuguese and Spanish. The tab's labels in the page itself (its name,
 * the example's text, the breaks) are page words in siteWords.ts, as every template word is. One phrase for each mark,
 * everywhere: "the shop signed that it got it", "only the business's own record". No long dash, no capitals for
 * stress; a person's text is never here.
 */
import type { SiteLang } from './siteWords.js';
import type { AuditBreak } from './tryAuditFlow.js';

/** The verdicts that the card has words of its own for; any other refusal of an export reads `other`. */
export type AuditVerdictWord = 'ok' | 'breach' | 'not_checked' | 'bad_record' | 'version_not_approved' | 'other';

export interface AuditTryWords {
  /** The card's title and its line, by the replay's verdict. `{d}` only in `other`: the checker's own words. */
  verdict: Record<AuditVerdictWord, { title: string; line: string }>;
  /** What a step is, by its kind. `{price}`: the price of the quote that an accept answers. `{kind}`: any other kind. */
  step: { request: string; accept: string; acceptNoPrice: string; other: string };
  /** What the replay says of a step, by its code (Part 2 OBT-PMT-11.3-09). `breachAsk`: a breach of a step that the rules sent to the owner. */
  code: {
    ok: string; approved: string; breach: string; breachAsk: string; not_checked: string;
    fact_mismatch: string; answer_mismatch: string; version_not_in_force: string; bad_entry: string;
  };
  /** A step that the rules sent to the owner. `{why}`: the limits that it is over, from `because`. `askedPlain`: no limit is named. */
  asked: string;
  askedPlain: string;
  /** The limits of the test mandate, by the names that its record gives in `because`. */
  because: { price: string; month: string };
  /** A limit with another name: `{name}` is the mandate's own name of it. */
  becauseOther: string;
  /** What a step rests on beyond the business's own record (OBT-PMT-11.3-11). */
  rests: { got_note: string; refusal_note: string; no_note: string; note_not_checked: string; note_refused: string };
  /** The month's total that a step's check read: it counts `{n}` buys, and the shop signed for `{m}` of them. */
  total: string;
  /** A total of which the export does not hold every step. */
  totalIncomplete: string;
  rows: {
    business: string; businessValue: string; shop: string; shopValue: string;
    steps: string; shopSigned: string; ownWord: string;
    /** `{m}` of `{n}` steps. */
    of: string;
    /** The replay's verdict, as its code, with the row of Part 2 that gives it. */
    verdict: string;
  };
  /** A link to a row of Part 2: `{id}` is its requirement id. */
  rule: string;
  how: string;
  json: string;
  /** What each break shows. `{large}`: the price of the large buy. */
  lesson: Record<AuditBreak, string>;
}

export const AUDIT_TRY_WORDS: Readonly<Record<SiteLang, AuditTryWords>> = {
  en: {
    verdict: {
      ok: { title: "Within the owner's rules", line: 'The rules allowed each step, or the owner approved it.' },
      breach: { title: 'A breach', line: "At least one step is outside the owner's rules." },
      not_checked: { title: 'Not all could be checked', line: 'The export lacks what the replay needs for a step, so the replay does not say that this step is within the rules.' },
      bad_record: { title: 'The record is refused', line: 'The decision record does not keep its chain, so the replay reads no step of it.' },
      version_not_approved: { title: 'The rules are refused', line: 'The export holds no approval of the owner for the rules, so the replay reads no step.' },
      other: { title: 'The export is refused', line: '{d}.' },
    },
    step: {
      request: 'It asked the shop for a price',
      accept: 'It bought for {price}',
      acceptNoPrice: 'It accepted a quote that the export lacks',
      other: 'It signed a step ({kind})',
    },
    code: {
      ok: 'Allowed by the rules.',
      approved: 'The owner approved it.',
      breach: 'The rules did not allow it: a breach.',
      breachAsk: 'The export holds no approval of the owner for it: a breach.',
      not_checked: 'Not checked: the export lacks a step that the replay needs for it.',
      fact_mismatch: 'A fact of the record does not agree with the kept steps: a breach.',
      answer_mismatch: 'The replay gives another answer than the record states: a breach.',
      version_not_in_force: 'The rules that the record names were not in force at that time: a breach.',
      bad_entry: 'An entry of the record for this step breaks the rules of the record, so it does not count: a breach.',
    },
    asked: 'The rules sent it to the owner: it is {why}.',
    askedPlain: 'The rules sent it to the owner.',
    because: { price: 'over the limit for one buy', month: "over the month's total" },
    becauseOther: 'outside the limit "{name}"',
    rests: {
      got_note: 'The shop signed that it got it.',
      refusal_note: 'The shop signed that it refused it.',
      no_note: "Only the business's own record: the export holds no note of the shop for it.",
      note_not_checked: "Only the business's own record: the reader holds no key of the shop, so the shop's note is not checked.",
      note_refused: "Only the business's own record: the shop's note for it does not pass its check.",
    },
    total: "Buys in the month's total: {n}. The shop signed that it got: {m}.",
    totalIncomplete: 'The export does not hold every step of this total.',
    rows: {
      business: 'Business',
      businessValue: 'a test business of the OBT test kit',
      shop: 'Shop',
      shopValue: 'a test shop of the OBT test kit',
      steps: 'Steps that the software signed',
      shopSigned: 'The shop signed that it got',
      ownWord: "Only the business's own record",
      of: '{m} of {n}',
      verdict: "The replay's verdict",
    },
    rule: 'Part 2, {id}',
    how: 'What the replay says of each step (Part 2, clause 11.3)',
    json: "The replay's answer (JSON)",
    lesson: {
      nothing: 'The auditor runs the replay on the export, and on nothing else. For each step that the software signed, the replay says if the rules allowed it or the owner approved it, and if the shop signed that it got it.',
      no_approval: 'The rules sent the buy for {large} to the owner. The software signed it, and the export holds no approval of the owner. The replay names the step a breach.',
      record_changed: "In the record, the answer for the buy for {large} was changed from \"ask the owner\" to \"yes\". Each line of the record names the digest of the line before it, so the chain no longer holds, and the replay refuses the record.",
      rules_not_approved: "The export lacks the owner's approval of the rules. Rules that the owner did not approve count for nothing, so the replay reads no step.",
      quote_left_out: "The export lacks the shop's quote for {large}. The replay cannot know the price that the software accepted, so it does not say \"the owner approved it\": it says \"not checked\".",
      no_shop_key: "The auditor holds no key of the shop. The verdict does not change: it depends on the export alone. But no note of the shop is checked, so each step rests on only the business's own record. This is the normal case for a reader that has not checked the shop's Business Key.",
      notes_left_out: "The export holds no note of the shop. The verdict does not change. Each step rests on only the business's own record.",
    },
  },
  pt: {
    verdict: {
      ok: { title: 'Dentro das regras do dono', line: 'As regras permitiram cada passo, ou o dono aprovou-o.' },
      breach: { title: 'Uma violação', line: 'Pelo menos um passo está fora das regras do dono.' },
      not_checked: { title: 'Nem tudo pôde ser verificado', line: 'Falta na exportação aquilo de que a revisão precisa para um passo, por isso a revisão não diz que esse passo esteja dentro das regras.' },
      bad_record: { title: 'O registo é recusado', line: 'O registo de decisões não mantém a sua cadeia, por isso a revisão não lê nenhum passo dele.' },
      version_not_approved: { title: 'As regras são recusadas', line: 'A exportação não tem a aprovação do dono para as regras, por isso a revisão não lê nenhum passo.' },
      other: { title: 'A exportação é recusada', line: '{d}.' },
    },
    step: {
      request: 'Pediu um preço à loja',
      accept: 'Comprou por {price}',
      acceptNoPrice: 'Aceitou um orçamento que falta na exportação',
      other: 'Assinou um passo ({kind})',
    },
    code: {
      ok: 'Permitido pelas regras.',
      approved: 'O dono aprovou-o.',
      breach: 'As regras não o permitiam: uma violação.',
      breachAsk: 'A exportação não tem a aprovação do dono para ele: uma violação.',
      not_checked: 'Não verificado: falta na exportação um passo de que a revisão precisa para ele.',
      fact_mismatch: 'Um facto do registo não concorda com os passos guardados: uma violação.',
      answer_mismatch: 'A revisão dá outra resposta que não a que o registo indica: uma violação.',
      version_not_in_force: 'As regras que o registo indica não estavam em vigor nesse momento: uma violação.',
      bad_entry: 'Uma entrada do registo para este passo não cumpre as regras do registo, por isso não conta: uma violação.',
    },
    asked: 'As regras enviaram-no ao dono: está {why}.',
    askedPlain: 'As regras enviaram-no ao dono.',
    because: { price: 'acima do limite para uma compra', month: 'acima do total do mês' },
    becauseOther: 'fora do limite "{name}"',
    rests: {
      got_note: 'A loja assinou que o recebeu.',
      refusal_note: 'A loja assinou que o recusou.',
      no_note: 'Só o registo da própria empresa: a exportação não tem nenhuma nota da loja para ele.',
      note_not_checked: 'Só o registo da própria empresa: o leitor não tem nenhuma chave da loja, por isso a nota da loja não é verificada.',
      note_refused: 'Só o registo da própria empresa: a nota da loja para ele não passa na sua verificação.',
    },
    total: 'Compras no total do mês: {n}. A loja assinou que recebeu: {m}.',
    totalIncomplete: 'A exportação não tem todos os passos deste total.',
    rows: {
      business: 'Empresa',
      businessValue: 'uma empresa de teste do kit de testes OBT',
      shop: 'Loja',
      shopValue: 'uma loja de teste do kit de testes OBT',
      steps: 'Passos que o software assinou',
      shopSigned: 'A loja assinou que recebeu',
      ownWord: 'Só o registo da própria empresa',
      of: '{m} de {n}',
      verdict: 'O veredicto da revisão',
    },
    rule: 'Parte 2, {id}',
    how: 'O que a revisão diz de cada passo (Parte 2, cláusula 11.3)',
    json: 'A resposta da revisão (JSON)',
    lesson: {
      nothing: 'O auditor faz a revisão da exportação, e de mais nada. Para cada passo que o software assinou, a revisão diz se as regras o permitiram ou se o dono o aprovou, e se a loja assinou que o recebeu.',
      no_approval: 'As regras enviaram a compra por {large} ao dono. O software assinou-a, e a exportação não tem a aprovação do dono. A revisão chama a este passo uma violação.',
      record_changed: 'No registo, a resposta para a compra por {large} foi alterada de "perguntar ao dono" para "sim". Cada linha do registo indica o resumo da linha anterior, por isso a cadeia deixa de ser válida, e a revisão recusa o registo.',
      rules_not_approved: 'Falta na exportação a aprovação do dono para as regras. Regras que o dono não aprovou não valem nada, por isso a revisão não lê nenhum passo.',
      quote_left_out: 'Falta na exportação o orçamento da loja de {large}. A revisão não pode saber o preço que o software aceitou, por isso não diz "o dono aprovou-o": diz "não verificado".',
      no_shop_key: 'O auditor não tem nenhuma chave da loja. O veredicto não muda: depende só da exportação. Mas nenhuma nota da loja é verificada, por isso cada passo assenta só no registo da própria empresa. Este é o caso normal de um leitor que não verificou a Business Key da loja.',
      notes_left_out: 'A exportação não tem nenhuma nota da loja. O veredicto não muda. Cada passo assenta só no registo da própria empresa.',
    },
  },
  es: {
    verdict: {
      ok: { title: 'Dentro de las reglas del dueño', line: 'Las reglas permitieron cada paso, o el dueño lo aprobó.' },
      breach: { title: 'Un incumplimiento', line: 'Al menos un paso está fuera de las reglas del dueño.' },
      not_checked: { title: 'No todo se pudo verificar', line: 'A la exportación le falta lo que la revisión necesita para un paso, por eso la revisión no dice que ese paso esté dentro de las reglas.' },
      bad_record: { title: 'El registro se rechaza', line: 'El registro de decisiones no mantiene su cadena, por eso la revisión no lee ningún paso de él.' },
      version_not_approved: { title: 'Las reglas se rechazan', line: 'La exportación no tiene la aprobación del dueño para las reglas, por eso la revisión no lee ningún paso.' },
      other: { title: 'La exportación se rechaza', line: '{d}.' },
    },
    step: {
      request: 'Pidió un precio a la tienda',
      accept: 'Compró por {price}',
      acceptNoPrice: 'Aceptó un presupuesto que falta en la exportación',
      other: 'Firmó un paso ({kind})',
    },
    code: {
      ok: 'Permitido por las reglas.',
      approved: 'El dueño lo aprobó.',
      breach: 'Las reglas no lo permitían: un incumplimiento.',
      breachAsk: 'La exportación no tiene la aprobación del dueño para él: un incumplimiento.',
      not_checked: 'No verificado: a la exportación le falta un paso que la revisión necesita para él.',
      fact_mismatch: 'Un hecho del registro no concuerda con los pasos guardados: un incumplimiento.',
      answer_mismatch: 'La revisión da otra respuesta que la que indica el registro: un incumplimiento.',
      version_not_in_force: 'Las reglas que indica el registro no estaban en vigor en ese momento: un incumplimiento.',
      bad_entry: 'Una entrada del registro para este paso no cumple las reglas del registro, por eso no cuenta: un incumplimiento.',
    },
    asked: 'Las reglas lo enviaron al dueño: está {why}.',
    askedPlain: 'Las reglas lo enviaron al dueño.',
    because: { price: 'por encima del límite para una compra', month: 'por encima del total del mes' },
    becauseOther: 'fuera del límite "{name}"',
    rests: {
      got_note: 'La tienda firmó que lo recibió.',
      refusal_note: 'La tienda firmó que lo rechazó.',
      no_note: 'Solo el registro de la propia empresa: la exportación no tiene ninguna nota de la tienda para él.',
      note_not_checked: 'Solo el registro de la propia empresa: el lector no tiene ninguna clave de la tienda, por eso la nota de la tienda no se verifica.',
      note_refused: 'Solo el registro de la propia empresa: la nota de la tienda para él no pasa su verificación.',
    },
    total: 'Compras en el total del mes: {n}. La tienda firmó que recibió: {m}.',
    totalIncomplete: 'La exportación no tiene todos los pasos de este total.',
    rows: {
      business: 'Empresa',
      businessValue: 'una empresa de prueba del kit de pruebas OBT',
      shop: 'Tienda',
      shopValue: 'una tienda de prueba del kit de pruebas OBT',
      steps: 'Pasos que firmó el software',
      shopSigned: 'La tienda firmó que recibió',
      ownWord: 'Solo el registro de la propia empresa',
      of: '{m} de {n}',
      verdict: 'El veredicto de la revisión',
    },
    rule: 'Parte 2, {id}',
    how: 'Lo que la revisión dice de cada paso (Parte 2, cláusula 11.3)',
    json: 'La respuesta de la revisión (JSON)',
    lesson: {
      nothing: 'El auditor hace la revisión de la exportación, y de nada más. Para cada paso que firmó el software, la revisión dice si las reglas lo permitieron o si el dueño lo aprobó, y si la tienda firmó que lo recibió.',
      no_approval: 'Las reglas enviaron la compra por {large} al dueño. El software la firmó, y la exportación no tiene la aprobación del dueño. La revisión llama a este paso un incumplimiento.',
      record_changed: 'En el registro, la respuesta para la compra por {large} se cambió de "preguntar al dueño" a "sí". Cada línea del registro indica el resumen de la línea anterior, por eso la cadena deja de ser válida, y la revisión rechaza el registro.',
      rules_not_approved: 'A la exportación le falta la aprobación del dueño para las reglas. Las reglas que el dueño no aprobó no valen nada, por eso la revisión no lee ningún paso.',
      quote_left_out: 'A la exportación le falta el presupuesto de la tienda de {large}. La revisión no puede saber el precio que aceptó el software, por eso no dice "el dueño lo aprobó": dice "no verificado".',
      no_shop_key: 'El auditor no tiene ninguna clave de la tienda. El veredicto no cambia: depende solo de la exportación. Pero ninguna nota de la tienda se verifica, por eso cada paso se apoya solo en el registro de la propia empresa. Este es el caso normal de un lector que no ha verificado la Business Key de la tienda.',
      notes_left_out: 'La exportación no tiene ninguna nota de la tienda. El veredicto no cambia. Cada paso se apoya solo en el registro de la propia empresa.',
    },
  },
};
