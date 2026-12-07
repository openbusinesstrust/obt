/**
 * The words of "Try a part", the deal steps tab (tryStepFlow.ts): the answer card of a deal's four step checks and
 * what each break shows, in English, Portuguese and Spanish. The tab's labels in the page itself (its name, the
 * breaks) are page words in siteWords.ts, as every template word is. No long dash; a person's text is never here.
 */
import type { SiteLang } from './siteWords.js';
import type { DealStep, StepBreak } from './tryStepFlow.js';

export interface StepTryWords {
  /** Each step of the deal, as the card names it. */
  kinds: Record<DealStep, string>;
  /** The two businesses, as `who` names them. */
  sides: { seller: string; buyer: string };
  /** Who signs a step and who checks it, for a step not made: `{from}` and `{to}` are `sides`. */
  who: string;
  /** The same for a step made: `{t}` is when its receiver got it (UTC). */
  whoAt: string;
  /** A step its receiver checked and that passed. */
  passed: string;
  /** A step after a refused one: the deal stopped. */
  notMade: string;
  /** A refused step's row of Part 11 clause 9: `{id}` is its requirement id. */
  rule: string;
  /** The link of a step that passed: clause 9 as a whole. */
  clause9: string;
  how: string;
  json: string;
  verdict: { valid: string; validLine: string; notValid: string; notChecked: string };
  /** Why a step is refused, by its code. `{d}` only in `other`: the checker's own words. */
  failure: {
    no_key: string; bad_signature: string; terms_mismatch: string; until_after_key: string; answered_expired: string; answered_closed: string;
    not_for_us: string; wrong_role: string; second_deliver: string; wrong_deal: string; other: string;
  };
  rows: { seller: string; buyer: string; buyerValue: string; price: string; until: string; checkedAt: string; hidden: string };
  /** What each break shows. */
  lesson: Record<StepBreak, string>;
}

export const STEP_TRY_WORDS: Readonly<Record<SiteLang, StepTryWords>> = {
  en: {
    kinds: { quote: 'Quote', accept: 'Accept', deliver: 'Deliver', confirm: 'Confirm' },
    sides: { seller: 'seller', buyer: 'buyer' },
    who: '(the {from} signs, the {to} checks)',
    whoAt: '(the {from} signs, the {to} gets it at {t} and checks it)',
    passed: 'Its receiver checks it: every row of clause 9 that applies passes.',
    notMade: 'Not made: the deal stopped at the step before.',
    rule: 'Part 11, {id}',
    clause9: 'Part 11, clause 9',
    how: 'How each business checked the step it got (Part 11, clause 9)',
    json: 'The steps as their receivers got them (JSON)',
    verdict: {
      valid: 'The example deal holds',
      validLine: 'Each step passed the check of the business that got it.',
      notValid: 'Not valid',
      notChecked: 'A step could not be checked in full.',
    },
    failure: {
      no_key: "The seller's key is not valid, so no step it signs is taken.",
      bad_signature: 'This step is no longer as it was signed.',
      terms_mismatch: 'The terms the buyer holds are not the ones the quote names.',
      until_after_key: "The quote stays open after the seller's key ends.",
      answered_expired: 'The accept arrived after the end of the quote.',
      answered_closed: 'The quote was already closed when the accept arrived.',
      not_for_us: 'The accept is for another business, not for the seller.',
      wrong_role: 'The deliver is signed by the buyer, not by the seller.',
      second_deliver: 'The deal already holds a deliver.',
      wrong_deal: 'The confirm names another deal than the deliver it answers.',
      other: '{d}.',
    },
    rows: {
      seller: 'Seller',
      buyer: 'Buyer',
      buyerValue: 'a business with a key made in this page',
      price: 'Price',
      until: 'Quote open until',
      checkedAt: "Seller's key checked at",
      hidden: 'hidden',
    },
    lesson: {
      nothing: 'The seller quotes, the buyer accepts, the seller delivers, the buyer confirms. Each business checks the step it gets, with its own record. Every step passes.',
      change_price: 'The price in the quote was changed after the seller signed it. The signature no longer matches, so the buyer refuses the quote.',
      other_terms: 'The buyer holds terms with one word changed: 90 days to pay, not 30. Their digest is not the one the quote names, so the buyer refuses the quote.',
      after_key: "The quote stays open after the seller's key ends. A step never stays open longer than the key that signed it, so the buyer refuses the quote.",
      late_accept: 'The buyer accepts after the end of the quote. A quote binds its seller only until its end, so the seller refuses the accept.',
      closed: 'The buyer first answered the quote with an offer of its own, and that answer closed the quote. Only an open quote can be accepted, so the seller refuses the accept.',
      not_for_us: 'The accept is addressed to another business. A business checks that a step is for it, so the seller refuses the accept.',
      buyer_delivers: 'The buyer signs a deliver. Only the seller delivers, so the seller refuses it.',
      second_deliver: 'The buyer already holds a deliver for this deal. A deal like this one holds one deliver only, so the buyer refuses this one.',
      other_deal: 'The confirm names another deal than the deliver it answers. An answer carries the deal of the step it answers, so the seller refuses it.',
    },
  },
  pt: {
    kinds: { quote: 'Orçamento', accept: 'Aceitação', deliver: 'Entrega', confirm: 'Confirmação' },
    sides: { seller: 'vendedor', buyer: 'comprador' },
    who: '(o {from} assina, o {to} verifica)',
    whoAt: '(o {from} assina, o {to} recebe-o às {t} e verifica-o)',
    passed: 'Quem recebe o passo verifica-o: todas as linhas da cláusula 9 que se aplicam passam.',
    notMade: 'Não foi feito: o negócio parou no passo anterior.',
    rule: 'Parte 11, {id}',
    clause9: 'Parte 11, cláusula 9',
    how: 'Como cada empresa verificou o passo que recebeu (Parte 11, cláusula 9)',
    json: 'Os passos como chegaram a quem os recebeu (JSON)',
    verdict: {
      valid: 'O negócio de exemplo é válido',
      validLine: 'Cada passo passou a verificação da empresa que o recebeu.',
      notValid: 'Não válido',
      notChecked: 'Não foi possível verificar um passo por inteiro.',
    },
    failure: {
      no_key: 'A chave do vendedor não é válida, por isso nenhum passo que assine é aceite.',
      bad_signature: 'Este passo já não está como foi assinado.',
      terms_mismatch: 'Os termos que o comprador tem não são os que o orçamento indica.',
      until_after_key: 'O orçamento fica aberto depois do fim da chave do vendedor.',
      answered_expired: 'A aceitação chegou depois do fim do orçamento.',
      answered_closed: 'O orçamento já estava fechado quando a aceitação chegou.',
      not_for_us: 'A aceitação é para outra empresa, não para o vendedor.',
      wrong_role: 'A entrega está assinada pelo comprador, não pelo vendedor.',
      second_deliver: 'O negócio já tem uma entrega.',
      wrong_deal: 'A confirmação indica outro negócio que não o da entrega a que responde.',
      other: '{d}.',
    },
    rows: {
      seller: 'Vendedor',
      buyer: 'Comprador',
      buyerValue: 'uma empresa com uma chave criada nesta página',
      price: 'Preço',
      until: 'Orçamento aberto até',
      checkedAt: 'Chave do vendedor verificada em',
      hidden: 'escondido',
    },
    lesson: {
      nothing: 'O vendedor faz um orçamento, o comprador aceita, o vendedor entrega, o comprador confirma. Cada empresa verifica o passo que recebe, com o seu próprio registo. Todos os passos passam.',
      change_price: 'O preço do orçamento foi alterado depois de o vendedor o assinar. A assinatura já não corresponde, por isso o comprador recusa o orçamento.',
      other_terms: 'O comprador tem termos com uma palavra alterada: 90 dias para pagar, não 30. O seu resumo não é o que o orçamento indica, por isso o comprador recusa o orçamento.',
      after_key: 'O orçamento fica aberto depois do fim da chave do vendedor. Um passo nunca fica aberto mais tempo do que a chave que o assinou, por isso o comprador recusa o orçamento.',
      late_accept: 'O comprador aceita depois do fim do orçamento. Um orçamento só obriga o vendedor até ao seu fim, por isso o vendedor recusa a aceitação.',
      closed: 'O comprador já tinha respondido ao orçamento com uma proposta sua, e essa resposta fechou o orçamento. Só se pode aceitar um orçamento aberto, por isso o vendedor recusa a aceitação.',
      not_for_us: 'A aceitação é dirigida a outra empresa. Uma empresa verifica que um passo é para ela, por isso o vendedor recusa a aceitação.',
      buyer_delivers: 'O comprador assina uma entrega. Só o vendedor entrega, por isso o vendedor recusa-a.',
      second_deliver: 'O comprador já tem uma entrega deste negócio. Um negócio como este tem uma só entrega, por isso o comprador recusa esta.',
      other_deal: 'A confirmação indica outro negócio que não o da entrega a que responde. Uma resposta leva o negócio do passo a que responde, por isso o vendedor recusa-a.',
    },
  },
  es: {
    kinds: { quote: 'Presupuesto', accept: 'Aceptación', deliver: 'Entrega', confirm: 'Confirmación' },
    sides: { seller: 'vendedor', buyer: 'comprador' },
    who: '(el {from} firma, el {to} verifica)',
    whoAt: '(el {from} firma, el {to} lo recibe a las {t} y lo verifica)',
    passed: 'Quien recibe el paso lo verifica: todas las filas de la cláusula 9 que se aplican pasan.',
    notMade: 'No se hizo: la operación se detuvo en el paso anterior.',
    rule: 'Parte 11, {id}',
    clause9: 'Parte 11, cláusula 9',
    how: 'Cómo cada empresa verificó el paso que recibió (Parte 11, cláusula 9)',
    json: 'Los pasos como llegaron a quien los recibió (JSON)',
    verdict: {
      valid: 'La operación de ejemplo es válida',
      validLine: 'Cada paso pasó la verificación de la empresa que lo recibió.',
      notValid: 'No válida',
      notChecked: 'No se pudo verificar un paso por completo.',
    },
    failure: {
      no_key: 'La clave del vendedor no es válida, así que no se acepta ningún paso que firme.',
      bad_signature: 'Este paso ya no está como se firmó.',
      terms_mismatch: 'Los términos que tiene el comprador no son los que indica el presupuesto.',
      until_after_key: 'El presupuesto sigue abierto después del fin de la clave del vendedor.',
      answered_expired: 'La aceptación llegó después del fin del presupuesto.',
      answered_closed: 'El presupuesto ya estaba cerrado cuando llegó la aceptación.',
      not_for_us: 'La aceptación es para otra empresa, no para el vendedor.',
      wrong_role: 'La entrega está firmada por el comprador, no por el vendedor.',
      second_deliver: 'La operación ya tiene una entrega.',
      wrong_deal: 'La confirmación indica una operación distinta de la de la entrega a la que responde.',
      other: '{d}.',
    },
    rows: {
      seller: 'Vendedor',
      buyer: 'Comprador',
      buyerValue: 'una empresa con una clave creada en esta página',
      price: 'Precio',
      until: 'Presupuesto abierto hasta',
      checkedAt: 'Clave del vendedor verificada el',
      hidden: 'oculto',
    },
    lesson: {
      nothing: 'El vendedor hace un presupuesto, el comprador acepta, el vendedor entrega, el comprador confirma. Cada empresa verifica el paso que recibe, con su propio registro. Todos los pasos pasan.',
      change_price: 'El precio del presupuesto se cambió después de que el vendedor lo firmara. La firma ya no coincide, así que el comprador rechaza el presupuesto.',
      other_terms: 'El comprador tiene unos términos con una palabra cambiada: 90 días para pagar, no 30. Su resumen no es el que indica el presupuesto, así que el comprador rechaza el presupuesto.',
      after_key: 'El presupuesto sigue abierto después del fin de la clave del vendedor. Un paso nunca sigue abierto más tiempo que la clave que lo firmó, así que el comprador rechaza el presupuesto.',
      late_accept: 'El comprador acepta después del fin del presupuesto. Un presupuesto solo obliga al vendedor hasta su fin, así que el vendedor rechaza la aceptación.',
      closed: 'El comprador ya había respondido al presupuesto con una oferta propia, y esa respuesta cerró el presupuesto. Solo se puede aceptar un presupuesto abierto, así que el vendedor rechaza la aceptación.',
      not_for_us: 'La aceptación va dirigida a otra empresa. Una empresa verifica que un paso es para ella, así que el vendedor rechaza la aceptación.',
      buyer_delivers: 'El comprador firma una entrega. Solo el vendedor entrega, así que el vendedor la rechaza.',
      second_deliver: 'El comprador ya tiene una entrega de esta operación. Una operación como esta tiene una sola entrega, así que el comprador rechaza esta.',
      other_deal: 'La confirmación indica una operación distinta de la de la entrega a la que responde. Una respuesta lleva la operación del paso al que responde, así que el vendedor la rechaza.',
    },
  },
};
