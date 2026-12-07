/**
 * The words of "Try a part", the Parts tab (tryPartsFlow.ts): the answer card of the parts of a delivery and what each
 * break shows, in English, Portuguese and Spanish. The tab's labels in the page itself (its name, the breaks) are page
 * words in siteWords.ts, as every template word is. No long dash; a person's text is never here.
 */
import type { SiteLang } from './siteWords.js';
import type { PartBreak } from './tryPartsFlow.js';

export interface PartsTryWords {
  /** A part's title, by its subcontractor: `{n}` is its place in the seller's list. Never "Part {n}": the parts of OBT are named so. */
  subcontractor: string;
  /** The link of a part that passed: row 9-13 as a whole. */
  row: string;
  /** A refused part's rule of row 9-13: `{n}` is the rule's number. */
  rule: string;
  /** A part every rule passed. */
  passed: string;
  /** A part not read: the deliver did not pass. */
  notChecked: string;
  how: string;
  json: string;
  verdict: { valid: string; validLine: string; notValid: string; deliverRefused: string };
  /** Why a part is not relied on, by its code. `{d}` only in `other`: the checker's own words. */
  failure: {
    part_not_held: string; part_malformed: string; part_not_for_the_seller: string; part_expired: string; part_key_not_as_shown: string;
    part_wrong_key: string; part_key_not_valid: string; part_bad_signature: string; part_of_the_seller: string; other: string;
  };
  rows: { seller: string; deliver: string; deliverPassed: string; deliverRefused: string; checkedAt: string; hidden: string };
  /** What each break shows. */
  lesson: Record<PartBreak, string>;
}

export const PARTS_TRY_WORDS: Readonly<Record<SiteLang, PartsTryWords>> = {
  en: {
    subcontractor: 'Subcontractor {n}',
    row: 'Part 11, 9-13',
    rule: 'Part 11, 9-13, rule {n}',
    passed: 'The buyer may rely on this part: every rule of 9-13 passes.',
    notChecked: 'Not checked: the deliver did not pass.',
    how: 'How the buyer checked each part (Part 11, 9-13)',
    json: 'The deliver and the parts file as the buyer got them (JSON)',
    verdict: {
      valid: 'Each example part holds',
      validLine: 'The buyer may rely on each part the seller names.',
      notValid: 'Not every part holds',
      deliverRefused: 'The deliver did not pass, so no part is read.',
    },
    failure: {
      part_not_held: 'The buyer holds no note for this part.',
      part_malformed: 'The note is not well formed.',
      part_not_for_the_seller: 'The note is for another seller.',
      part_expired: 'The note had ended when the buyer got it.',
      part_key_not_as_shown: 'The key beside the note is not the one the note names.',
      part_wrong_key: 'The note names another signer than the key beside it.',
      part_key_not_valid: "The subcontractor's key is not valid.",
      part_bad_signature: "The note is not signed with the subcontractor's key.",
      part_of_the_seller: "The part is the seller's own business.",
      other: '{d}.',
    },
    rows: {
      seller: 'Seller',
      deliver: 'Deliver',
      deliverPassed: 'passes its own check (Part 11, clause 9)',
      deliverRefused: 'refused',
      checkedAt: 'Parts checked at',
      hidden: 'hidden',
    },
    lesson: {
      nothing: 'Each subcontractor signed a part note for the seller with the key of its own business, and the seller names it in its deliver. The buyer checks each part, and each one holds.',
      no_file: 'The seller sends the deliver but not its parts file. The buyer holds no note, so it relies on no part yet. The deliver itself still passes.',
      to_itself: 'The subcontractor addresses its note to its own key, not to the seller. A note goes from one key to another, so the buyer refuses the part.',
      other_seller: 'The note is for another seller, not for this one. A part counts only for the seller it was signed for.',
      expired: 'The note ended at the start of the day, before the buyer got it. A note counts only until its end.',
      other_presentation: "Beside the note, the seller puts another view of the subcontractor's key, which shows its name only. The note names the view that also shows its tax number, so the buyer refuses the part.",
      other_signer: 'The note names another business as its signer, not the key beside it. So the buyer refuses the part.',
      key_cancelled: "The subcontractor's key is cancelled on its status list. A part needs a valid key when the buyer gets it.",
      seller_signs: "The seller writes the note itself, in the subcontractor's name. It is not signed with the subcontractor's key, so the buyer refuses the part.",
      seller_itself: 'The seller names itself as a part, with a second key of its own. Both keys show the same tax number, so the buyer sees one business and refuses the part.',
    },
  },
  pt: {
    subcontractor: 'Subcontratado {n}',
    row: 'Parte 11, 9-13',
    rule: 'Parte 11, 9-13, regra {n}',
    passed: 'O comprador pode confiar nesta parte: todas as regras de 9-13 passam.',
    notChecked: 'Não verificada: a entrega não passou.',
    how: 'Como o comprador verificou cada parte (Parte 11, 9-13)',
    json: 'A entrega e o ficheiro das partes como o comprador os recebeu (JSON)',
    verdict: {
      valid: 'Cada parte de exemplo é válida',
      validLine: 'O comprador pode confiar em cada parte que o vendedor indica.',
      notValid: 'Nem todas as partes são válidas',
      deliverRefused: 'A entrega não passou, por isso nenhuma parte é lida.',
    },
    failure: {
      part_not_held: 'O comprador não tem a nota desta parte.',
      part_malformed: 'A nota não está bem formada.',
      part_not_for_the_seller: 'A nota é para outro vendedor.',
      part_expired: 'A nota já tinha terminado quando o comprador a recebeu.',
      part_key_not_as_shown: 'A chave junto à nota não é a que a nota indica.',
      part_wrong_key: 'A nota indica outro signatário que não a chave junto a ela.',
      part_key_not_valid: 'A chave do subcontratado não é válida.',
      part_bad_signature: 'A nota não está assinada com a chave do subcontratado.',
      part_of_the_seller: 'A parte é a própria empresa do vendedor.',
      other: '{d}.',
    },
    rows: {
      seller: 'Vendedor',
      deliver: 'Entrega',
      deliverPassed: 'passa a sua própria verificação (Parte 11, cláusula 9)',
      deliverRefused: 'recusada',
      checkedAt: 'Partes verificadas em',
      hidden: 'escondido',
    },
    lesson: {
      nothing: 'Cada subcontratado assinou uma nota de parte para o vendedor com a chave da sua própria empresa, e o vendedor indica-a na sua entrega. O comprador verifica cada parte, e cada uma é válida.',
      no_file: 'O vendedor envia a entrega, mas não o ficheiro das partes. O comprador não tem nenhuma nota, por isso ainda não confia em nenhuma parte. A entrega em si continua a passar.',
      to_itself: 'O subcontratado dirige a nota à sua própria chave, não ao vendedor. Uma nota vai de uma chave para outra, por isso o comprador recusa a parte.',
      other_seller: 'A nota é para outro vendedor, não para este. Uma parte só conta para o vendedor para quem foi assinada.',
      expired: 'A nota terminou no início do dia, antes de o comprador a receber. Uma nota só conta até ao seu fim.',
      other_presentation: 'Junto à nota, o vendedor coloca outra apresentação da chave do subcontratado, que mostra só o nome. A nota indica a apresentação que também mostra o número fiscal, por isso o comprador recusa a parte.',
      other_signer: 'A nota indica outra empresa como signatária, não a chave junto a ela. Por isso o comprador recusa a parte.',
      key_cancelled: 'A chave do subcontratado está anulada na sua lista de estado. Uma parte precisa de uma chave válida quando o comprador a recebe.',
      seller_signs: 'O próprio vendedor escreve a nota, em nome do subcontratado. Não está assinada com a chave do subcontratado, por isso o comprador recusa a parte.',
      seller_itself: 'O vendedor inclui-se a si próprio como parte, com uma segunda chave sua. As duas chaves mostram o mesmo número fiscal, por isso o comprador vê uma só empresa e recusa a parte.',
    },
  },
  es: {
    subcontractor: 'Subcontratista {n}',
    row: 'Parte 11, 9-13',
    rule: 'Parte 11, 9-13, regla {n}',
    passed: 'El comprador puede confiar en esta parte: todas las reglas de 9-13 pasan.',
    notChecked: 'No verificada: la entrega no pasó.',
    how: 'Cómo verificó el comprador cada parte (Parte 11, 9-13)',
    json: 'La entrega y el fichero de partes como los recibió el comprador (JSON)',
    verdict: {
      valid: 'Cada parte de ejemplo es válida',
      validLine: 'El comprador puede confiar en cada parte que indica el vendedor.',
      notValid: 'No todas las partes son válidas',
      deliverRefused: 'La entrega no pasó, así que no se lee ninguna parte.',
    },
    failure: {
      part_not_held: 'El comprador no tiene la nota de esta parte.',
      part_malformed: 'La nota no está bien formada.',
      part_not_for_the_seller: 'La nota es para otro vendedor.',
      part_expired: 'La nota ya había terminado cuando la recibió el comprador.',
      part_key_not_as_shown: 'La clave junto a la nota no es la que indica la nota.',
      part_wrong_key: 'La nota indica un firmante distinto de la clave junto a ella.',
      part_key_not_valid: 'La clave del subcontratista no es válida.',
      part_bad_signature: 'La nota no está firmada con la clave del subcontratista.',
      part_of_the_seller: 'La parte es la propia empresa del vendedor.',
      other: '{d}.',
    },
    rows: {
      seller: 'Vendedor',
      deliver: 'Entrega',
      deliverPassed: 'pasa su propia verificación (Parte 11, cláusula 9)',
      deliverRefused: 'rechazada',
      checkedAt: 'Partes verificadas el',
      hidden: 'oculto',
    },
    lesson: {
      nothing: 'Cada subcontratista firmó una nota de parte para el vendedor con la clave de su propia empresa, y el vendedor la indica en su entrega. El comprador verifica cada parte, y cada una es válida.',
      no_file: 'El vendedor envía la entrega, pero no el fichero de partes. El comprador no tiene ninguna nota, así que aún no confía en ninguna parte. La entrega en sí sigue pasando.',
      to_itself: 'El subcontratista dirige la nota a su propia clave, no al vendedor. Una nota va de una clave a otra, así que el comprador rechaza la parte.',
      other_seller: 'La nota es para otro vendedor, no para este. Una parte solo cuenta para el vendedor para el que se firmó.',
      expired: 'La nota terminó al inicio del día, antes de que la recibiera el comprador. Una nota solo cuenta hasta su fin.',
      other_presentation: 'Junto a la nota, el vendedor pone otra presentación de la clave del subcontratista, que muestra solo el nombre. La nota indica la presentación que también muestra el número fiscal, así que el comprador rechaza la parte.',
      other_signer: 'La nota indica otra empresa como firmante, no la clave junto a ella. Así que el comprador rechaza la parte.',
      key_cancelled: 'La clave del subcontratista está anulada en su lista de estado. Una parte necesita una clave válida cuando el comprador la recibe.',
      seller_signs: 'El propio vendedor escribe la nota, en nombre del subcontratista. No está firmada con la clave del subcontratista, así que el comprador rechaza la parte.',
      seller_itself: 'El vendedor se incluye a sí mismo como parte, con una segunda clave propia. Las dos claves muestran el mismo número fiscal, así que el comprador ve una sola empresa y rechaza la parte.',
    },
  },
};
