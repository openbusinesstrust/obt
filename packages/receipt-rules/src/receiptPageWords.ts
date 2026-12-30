/**
 * The words of the receipt's page (OBT-RCP-7-05: "a page that shows the receipt only"), in English, Portuguese
 * (pt-PT) and Spanish. User-text rules: correct diacritics, no em-dashes, no codes (each code the receipt carries
 * has its words here), currency symbols (the amounts go through host's money formatter, `receiptViewFormat.ts`). The
 * first issuer's tests hold them complete against the receipt's value sets.
 */
export type PageLang = 'en' | 'pt' | 'es';

export const RECEIPT_STATUS_WORDS = ['valid', 'invalid', 'suspended', 'withdrawn', 'replaced', 'corrected', 'unknown'] as const;
export type ReceiptStatusWord = (typeof RECEIPT_STATUS_WORDS)[number];

export const DOCUMENT_TYPES = ['380', '381', '383', '386', 'payment_document'] as const;
export const VAT_CATEGORIES = ['S', 'Z', 'E', 'AE', 'K', 'G', 'O', 'L', 'M'] as const;
export const LIABILITY_WHO = ['supplier', 'customer', 'none'] as const;
export const BUSINESS_PROOFS = ['vies_confirmed', 'vies_number_valid', 'other_proof', 'non_eu_tax_certificate', 'non_eu_tax_number', 'customer_word'] as const;
export const ASSURANCE_TREATMENTS = ['correct', 'provisional'] as const;
export const PLACE_OF_SUPPLY_RULES = [
  'ancillary_transport', 'cultural_activity', 'deemed_supplier', 'electronic_service', 'energy_via_network',
  'event_admission_physical', 'event_virtual', 'facilitation_service', 'general_service', 'goods', 'goods_chain_transport',
  'goods_distance_sale_imported', 'goods_distance_sale_intra_eu', 'goods_installed', 'goods_on_board', 'goods_transport',
  'goods_transport_intra_eu', 'immovable_property', 'immovable_property_transfer', 'intermediary',
  'listed_service_non_eu_consumer', 'passenger_transport', 'restaurant_catering', 'restaurant_catering_on_board',
  'transport_hire', 'travel_agent_margin', 'use_and_enjoyment', 'work_on_movable_property',
] as const;

type Of<T extends readonly string[], V = string> = Record<T[number], V>;

export interface ReceiptPageWords {
  htmlLang: string;
  title: string;
  status: Of<typeof RECEIPT_STATUS_WORDS>;
  statusLine: Record<Exclude<ReceiptStatusWord, 'valid'>, string>;
  sealedBy: (issuer: string, time: string) => string;
  label: { document: string; seller: string; buyer: string; decision: string; withholding: string; taxAuthority: string; promise: string; law: string };
  kind: Of<typeof DOCUMENT_TYPES>;
  issued: (date: string) => string;
  supplied: (date: string) => string;
  suppliedPeriod: (start: string, end: string) => string;
  corrects: (number: string, date: string) => string;
  /** A document a payment document pays (`document.preceding` of a `payment_document`, OBT-RCP-5.3-14, 5.3-24). */
  pays: (number: string, date: string) => string;
  /** `document.deal_steps` (OBT-RCP-5.3-22): how many signed deal steps the document names. */
  dealSteps: (n: number) => string;
  amount: { net: string; vat: string; total: string };
  taxNumberHidden: string;
  buyerKind: { business: string; consumer: string };
  treatedAsBusiness: (proof: string) => string;
  proof: Of<typeof BUSINESS_PROOFS>;
  allLines: string;
  lines: (list: string) => string;
  category: Of<typeof VAT_CATEGORIES, (rate: string) => string>;
  liability: Of<typeof LIABILITY_WHO>;
  placeOfSupply: (place: string) => string;
  region: Record<string, string>;
  rule: Of<typeof PLACE_OF_SUPPLY_RULES>;
  withholdingApplies: (rate: string, base: string, amount: string) => string;
  withholdingNone: string;
  /** The tax authority as the sentence names it, by the receipt's `report.to`. */
  authority: Record<string, string>;
  reportAccepted: (authority: string, time: string) => string;
  promise: Of<typeof ASSURANCE_TREATMENTS>;
  /** A payment document with no VAT decision (OBT-RCP-5.3-24): the VAT is on the documents it pays. */
  noDecision: string;
  terms: string;
  aContrario: string;
  /** "Art." before an article number. */
  art: string;
  /** An EU act by its ELI kind (Part 3 clause 5.5 `law[].act`). */
  euAct: Record<'dir' | 'reg' | 'reg_impl' | 'dec' | 'dec_impl', string>;
  receiptOnly: string;
  download: string;
  /** OBT-RCP-7-04: the receipt's time stamp, for a checker that gets the file, not the address. */
  downloadStamp: string;
  notReady: string;
  notFound: string;
  unreadable: string;
  notFoundTitle: string;
  /** The engine that decided, and whether its version was tested against the OBT VAT test sets (Part 6 clause 7). */
  engine: {
    name: (id: string, version: string) => string;
    tested: (level: number, company: string, day: string) => string;
    notTested: string;
    passes: (pack: string, version: string) => string;
    part: (pack: string, version: string, passed: number, cases: number) => string;
    /** Added after a pack's result when its version is an earlier one than the version run today. */
    earlier: string;
    /** The name of a VAT test set of no country, by its id. A country's set has its country's name (`testSetName`). */
    pack: Record<string, string>;
  };
}

const en: ReceiptPageWords = {
  htmlLang: 'en',
  title: 'VAT compliance receipt',
  status: { valid: 'Valid', invalid: 'Cancelled', suspended: 'Under review', withdrawn: 'Withdrawn', replaced: 'Replaced', corrected: 'Corrected', unknown: 'Unknown' },
  statusLine: {
    invalid: 'The document was cancelled. Do not rely on this receipt.',
    suspended: 'This receipt is under review. Do not rely on it for now.',
    withdrawn: 'This receipt was withdrawn: its VAT statement was wrong. The document stands until a credit or debit note corrects it.',
    replaced: 'A newer receipt exists for this document.',
    corrected: 'A credit or debit note corrects this document. Do not rely on its amounts or its VAT alone: read the note\'s receipt.',
    unknown: 'The status of this receipt cannot be read. Do not rely on it.',
  },
  sealedBy: (issuer, time) => `Sealed by ${issuer} · ${time}`,
  label: { document: 'Document', seller: 'Seller', buyer: 'Buyer', decision: 'VAT decision', withholding: 'Withholding', taxAuthority: 'Tax authority', promise: 'Promise', law: 'Law' },
  kind: { 380: 'Invoice', 381: 'Credit note', 383: 'Debit note', 386: 'Prepayment invoice', payment_document: 'Proof of payment' },
  issued: (d) => `issued ${d}`,
  supplied: (d) => `supplied ${d}`,
  suppliedPeriod: (a, b) => `supplied ${a} to ${b}`,
  corrects: (n, d) => `Corrects ${n} of ${d}`,
  pays: (n, d) => `Pays ${n} of ${d}`,
  dealSteps: (n) => (n === 1 ? 'Names 1 signed deal step' : `Names ${n} signed deal steps`),
  amount: { net: 'Net', vat: 'VAT', total: 'Total' },
  taxNumberHidden: 'tax number hidden',
  buyerKind: { business: 'a business', consumer: 'a consumer' },
  treatedAsBusiness: (p) => `Treated as a business: ${p}`,
  proof: {
    vies_confirmed: 'VAT number and name confirmed in VIES',
    vies_number_valid: 'VAT number valid in VIES',
    other_proof: 'other proof of business status',
    non_eu_tax_certificate: 'a certificate from the buyer\'s tax authority',
    non_eu_tax_number: 'a tax number outside the EU',
    customer_word: 'the buyer\'s own statement',
  },
  allLines: 'All lines',
  lines: (l) => `Lines ${l}`,
  category: {
    S: (r) => `VAT ${r} %`, Z: () => 'Zero rate', E: () => 'Exempt', AE: () => 'Reverse charge', K: () => 'Intra-EU supply, exempt',
    G: () => 'Export, exempt', O: () => 'Outside the scope of VAT', L: () => 'Canary Islands (IGIC)', M: () => 'Ceuta and Melilla (IPSI)',
  },
  liability: { supplier: 'The seller owes the VAT', customer: 'The buyer owes the VAT', none: 'No VAT is owed' },
  placeOfSupply: (p) => `Place of supply: ${p}`,
  region: { mainland: 'Mainland', azores: 'Azores', madeira: 'Madeira' },
  rule: {
    ancillary_transport: 'Services ancillary to transport', cultural_activity: 'Cultural, sports or similar activity',
    deemed_supplier: 'A platform as the deemed supplier', electronic_service: 'Electronic, telecom or broadcasting service',
    energy_via_network: 'Gas, electricity, heating or cooling through a network', event_admission_physical: 'Admission to an event',
    event_virtual: 'An event streamed or online', facilitation_service: 'Facilitation by a platform', general_service: 'General rule for services',
    goods: 'Goods, where they are', goods_chain_transport: 'Goods in a chain transaction', goods_distance_sale_imported: 'Distance sale of imported goods',
    goods_distance_sale_intra_eu: 'Intra-EU distance sale of goods', goods_installed: 'Goods installed or assembled',
    goods_on_board: 'Goods on board a ship, plane or train', goods_transport: 'Goods dispatched or transported',
    goods_transport_intra_eu: 'Intra-EU transport of goods', immovable_property: 'Service connected with immovable property',
    immovable_property_transfer: 'Transfer of immovable property', intermediary: 'Intermediary',
    listed_service_non_eu_consumer: 'A listed service to a consumer outside the EU', passenger_transport: 'Passenger transport',
    restaurant_catering: 'Restaurant or catering', restaurant_catering_on_board: 'Restaurant or catering on board',
    transport_hire: 'Hire of a means of transport', travel_agent_margin: 'Travel agent (margin scheme)',
    use_and_enjoyment: 'Effective use and enjoyment', work_on_movable_property: 'Work on movable property',
  },
  withholdingApplies: (r, b, a) => `By the buyer: ${r} % of ${b} = ${a}`,
  withholdingNone: 'None',
  authority: { 'PT-AT': 'to the Portuguese Tax Authority (AT)' },
  reportAccepted: (a, t) => `Communicated ${a}; accepted ${t}, as the issuer reports`,
  promise: {
    correct: 'The issuer states that the VAT treatment is correct under the law in force when the VAT became due, for the facts this receipt states. It does not bind a tax authority.',
    provisional: 'Provisional: the VAT treatment can still change.',
  },
  terms: 'Terms',
  noDecision: 'No VAT decision: the VAT is on the documents this one pays.',
  aContrario: '(a contrario)',
  art: 'Art.',
  euAct: { dir: 'Directive', reg: 'Regulation', reg_impl: 'Implementing Regulation', dec: 'Decision', dec_impl: 'Implementing Decision' },
  receiptOnly: 'This page shows the receipt only. The document itself is the legal record.',
  download: 'Download the receipt file',
  downloadStamp: 'Download its time stamp',
  notReady: 'This document\'s receipt is not ready yet. It appears here by itself: this page checks again every minute.',
  notFound: 'No receipt has this address. Check the address on your document.',
  unreadable: 'This receipt cannot be read right now. This page checks again every minute.',
  notFoundTitle: 'No receipt here',
  engine: {
    name: (id, version) => `Engine ${id} ${version}`,
    tested: (level, company, day) => `OBT VAT test sets, level ${level} (tested by ${company}, ${day})`,
    notTested: 'Not tested against the OBT VAT test sets for this version',
    passes: (pack, version) => `${pack} ${version} passes`,
    part: (pack, version, passed, cases) => `${pack} ${version}: ${passed} of ${cases}`,
    earlier: '(an earlier version)',
    pack: { 'eu-core': 'EU core', 'eu-commission': 'EU Commission examples', honesty: 'Honesty' },
  },
};

const pt: ReceiptPageWords = {
  htmlLang: 'pt-PT',
  title: 'Comprovativo OBT',
  status: { valid: 'Válido', invalid: 'Anulado', suspended: 'Em revisão', withdrawn: 'Retirado', replaced: 'Substituído', corrected: 'Corrigido', unknown: 'Desconhecido' },
  statusLine: {
    invalid: 'O documento foi anulado. Não confie neste comprovativo.',
    suspended: 'Este comprovativo está em revisão. Não confie nele por agora.',
    withdrawn: 'Este comprovativo foi retirado: a sua declaração de IVA estava errada. O documento mantém-se até uma nota de crédito ou de débito o corrigir.',
    replaced: 'Existe um comprovativo mais recente para este documento.',
    corrected: 'Uma nota de crédito ou de débito corrige este documento. Não confie apenas nos seus valores ou no seu IVA: leia o comprovativo da nota.',
    unknown: 'Não é possível ler o estado deste comprovativo. Não confie nele.',
  },
  sealedBy: (issuer, time) => `Selado por ${issuer} · ${time}`,
  label: { document: 'Documento', seller: 'Vendedor', buyer: 'Comprador', decision: 'Decisão de IVA', withholding: 'Retenção na fonte', taxAuthority: 'Autoridade tributária', promise: 'Compromisso', law: 'Lei' },
  kind: { 380: 'Fatura', 381: 'Nota de crédito', 383: 'Nota de débito', 386: 'Fatura de adiantamento', payment_document: 'Recibo' },
  issued: (d) => `emitido em ${d}`,
  supplied: (d) => `fornecido em ${d}`,
  suppliedPeriod: (a, b) => `fornecido de ${a} a ${b}`,
  corrects: (n, d) => `Corrige ${n} de ${d}`,
  pays: (n, d) => `Paga ${n} de ${d}`,
  dealSteps: (n) => (n === 1 ? 'Indica 1 passo assinado do negócio' : `Indica ${n} passos assinados do negócio`),
  amount: { net: 'Base tributável', vat: 'IVA', total: 'Total' },
  taxNumberHidden: 'número fiscal oculto',
  buyerKind: { business: 'empresa ou profissional', consumer: 'consumidor' },
  treatedAsBusiness: (p) => `Tratado como empresa: ${p}`,
  proof: {
    vies_confirmed: 'número de IVA e nome confirmados no VIES',
    vies_number_valid: 'número de IVA válido no VIES',
    other_proof: 'outra prova da qualidade de sujeito passivo',
    non_eu_tax_certificate: 'um certificado da autoridade tributária do comprador',
    non_eu_tax_number: 'um número fiscal fora da UE',
    customer_word: 'a declaração do próprio comprador',
  },
  allLines: 'Todas as linhas',
  lines: (l) => `Linhas ${l}`,
  category: {
    S: (r) => `IVA ${r} %`, Z: () => 'Taxa zero', E: () => 'Isento', AE: () => 'Autoliquidação', K: () => 'Transmissão intracomunitária, isenta',
    G: () => 'Exportação, isenta', O: () => 'Fora do âmbito do IVA', L: () => 'Canárias (IGIC)', M: () => 'Ceuta e Melilha (IPSI)',
  },
  liability: { supplier: 'O IVA é devido pelo vendedor', customer: 'O IVA é devido pelo comprador', none: 'Não é devido IVA' },
  placeOfSupply: (p) => `Local da operação: ${p}`,
  region: { mainland: 'Continente', azores: 'Açores', madeira: 'Madeira' },
  rule: {
    ancillary_transport: 'Serviços acessórios de transporte', cultural_activity: 'Atividade cultural, desportiva ou similar',
    deemed_supplier: 'Plataforma como fornecedor presumido', electronic_service: 'Serviço eletrónico, de telecomunicações ou de radiodifusão',
    energy_via_network: 'Gás, eletricidade, aquecimento ou arrefecimento através de rede', event_admission_physical: 'Acesso a um evento',
    event_virtual: 'Evento transmitido ou em linha', facilitation_service: 'Facilitação por uma plataforma', general_service: 'Regra geral dos serviços',
    goods: 'Bens, onde se encontram', goods_chain_transport: 'Bens numa operação em cadeia', goods_distance_sale_imported: 'Venda à distância de bens importados',
    goods_distance_sale_intra_eu: 'Venda à distância intracomunitária de bens', goods_installed: 'Bens instalados ou montados',
    goods_on_board: 'Bens a bordo de um navio, avião ou comboio', goods_transport: 'Bens expedidos ou transportados',
    goods_transport_intra_eu: 'Transporte intracomunitário de bens', immovable_property: 'Serviço relacionado com um imóvel',
    immovable_property_transfer: 'Transmissão de um imóvel', intermediary: 'Intermediário',
    listed_service_non_eu_consumer: 'Serviço da lista a um consumidor fora da UE', passenger_transport: 'Transporte de passageiros',
    restaurant_catering: 'Restauração ou catering', restaurant_catering_on_board: 'Restauração ou catering a bordo',
    transport_hire: 'Locação de um meio de transporte', travel_agent_margin: 'Agência de viagens (regime da margem)',
    use_and_enjoyment: 'Utilização e exploração efetivas', work_on_movable_property: 'Trabalhos sobre bens móveis',
  },
  withholdingApplies: (r, b, a) => `Pelo comprador: ${r} % de ${b} = ${a}`,
  withholdingNone: 'Sem retenção',
  authority: { 'PT-AT': 'à Autoridade Tributária e Aduaneira (AT)' },
  reportAccepted: (a, t) => `Comunicado ${a}; aceite em ${t}, segundo o emitente`,
  promise: {
    correct: 'O emitente declara que o tratamento do IVA está correto segundo a lei em vigor quando o IVA se tornou exigível, para os factos que este comprovativo indica. Não vincula a autoridade tributária.',
    provisional: 'Provisório: o tratamento do IVA ainda pode mudar.',
  },
  terms: 'Termos',
  noDecision: 'Sem decisão de IVA: o IVA está nos documentos que este paga.',
  aContrario: '(a contrario)',
  art: 'art.',
  euAct: { dir: 'Diretiva', reg: 'Regulamento', reg_impl: 'Regulamento de Execução', dec: 'Decisão', dec_impl: 'Decisão de Execução' },
  receiptOnly: 'Esta página mostra apenas o comprovativo. O próprio documento é o registo legal.',
  download: 'Descarregar o ficheiro do comprovativo',
  downloadStamp: 'Descarregar o selo temporal',
  notReady: 'O comprovativo deste documento ainda não está pronto. Aparece aqui sozinho: esta página volta a verificar a cada minuto.',
  notFound: 'Nenhum comprovativo tem este endereço. Confirme o endereço no seu documento.',
  unreadable: 'Não é possível ler este comprovativo agora. Esta página volta a verificar a cada minuto.',
  notFoundTitle: 'Nenhum comprovativo aqui',
  engine: {
    name: (id, version) => `Motor ${id} ${version}`,
    tested: (level, company, day) => `Conjuntos de testes de IVA OBT, nível ${level} (testado por ${company}, ${day})`,
    notTested: 'Não testado com os conjuntos de testes de IVA OBT nesta versão',
    passes: (pack, version) => `${pack} ${version}: aprovado`,
    part: (pack, version, passed, cases) => `${pack} ${version}: ${passed} de ${cases}`,
    earlier: '(uma versão anterior)',
    pack: { 'eu-core': 'Núcleo UE', 'eu-commission': 'Exemplos da Comissão Europeia', honesty: 'Honestidade' },
  },
};

const es: ReceiptPageWords = {
  htmlLang: 'es',
  title: 'Comprobante de conformidad del IVA',
  status: { valid: 'Válido', invalid: 'Anulado', suspended: 'En revisión', withdrawn: 'Retirado', replaced: 'Sustituido', corrected: 'Corregido', unknown: 'Desconocido' },
  statusLine: {
    invalid: 'El documento se anuló. No confíes en este comprobante.',
    suspended: 'Este comprobante está en revisión. No confíes en él por ahora.',
    withdrawn: 'Este comprobante se retiró: su declaración de IVA era errónea. El documento sigue vigente hasta que una nota de crédito o de débito lo corrija.',
    replaced: 'Existe un comprobante más reciente para este documento.',
    corrected: 'Una nota de crédito o de débito corrige este documento. No confíes solo en sus importes ni en su IVA: lee el comprobante de la nota.',
    unknown: 'No se puede leer el estado de este comprobante. No confíes en él.',
  },
  sealedBy: (issuer, time) => `Sellado por ${issuer} · ${time}`,
  label: { document: 'Documento', seller: 'Vendedor', buyer: 'Comprador', decision: 'Decisión de IVA', withholding: 'Retención', taxAuthority: 'Autoridad tributaria', promise: 'Compromiso', law: 'Ley' },
  kind: { 380: 'Factura', 381: 'Nota de crédito', 383: 'Nota de débito', 386: 'Factura de anticipo', payment_document: 'Recibo' },
  issued: (d) => `emitido el ${d}`,
  supplied: (d) => `suministrado el ${d}`,
  suppliedPeriod: (a, b) => `suministrado del ${a} al ${b}`,
  corrects: (n, d) => `Corrige ${n} del ${d}`,
  pays: (n, d) => `Paga ${n} del ${d}`,
  dealSteps: (n) => (n === 1 ? 'Indica 1 paso firmado de la operación' : `Indica ${n} pasos firmados de la operación`),
  amount: { net: 'Base imponible', vat: 'IVA', total: 'Total' },
  taxNumberHidden: 'número fiscal oculto',
  buyerKind: { business: 'empresa o profesional', consumer: 'consumidor' },
  treatedAsBusiness: (p) => `Tratado como empresa: ${p}`,
  proof: {
    vies_confirmed: 'número de IVA y nombre confirmados en VIES',
    vies_number_valid: 'número de IVA válido en VIES',
    other_proof: 'otra prueba de la condición de empresario',
    non_eu_tax_certificate: 'un certificado de la autoridad tributaria del comprador',
    non_eu_tax_number: 'un número fiscal fuera de la UE',
    customer_word: 'la declaración del propio comprador',
  },
  allLines: 'Todas las líneas',
  lines: (l) => `Líneas ${l}`,
  category: {
    S: (r) => `IVA ${r} %`, Z: () => 'Tipo cero', E: () => 'Exento', AE: () => 'Inversión del sujeto pasivo', K: () => 'Entrega intracomunitaria, exenta',
    G: () => 'Exportación, exenta', O: () => 'No sujeto al IVA', L: () => 'Canarias (IGIC)', M: () => 'Ceuta y Melilla (IPSI)',
  },
  liability: { supplier: 'El IVA lo debe el vendedor', customer: 'El IVA lo debe el comprador', none: 'No se debe IVA' },
  placeOfSupply: (p) => `Lugar de realización: ${p}`,
  region: { mainland: 'Continente', azores: 'Azores', madeira: 'Madeira' },
  rule: {
    ancillary_transport: 'Servicios accesorios al transporte', cultural_activity: 'Actividad cultural, deportiva o similar',
    deemed_supplier: 'Plataforma considerada proveedora', electronic_service: 'Servicio electrónico, de telecomunicaciones o de radiodifusión',
    energy_via_network: 'Gas, electricidad, calefacción o refrigeración por red', event_admission_physical: 'Acceso a un evento',
    event_virtual: 'Evento retransmitido o en línea', facilitation_service: 'Facilitación por una plataforma', general_service: 'Regla general de los servicios',
    goods: 'Bienes, donde se encuentran', goods_chain_transport: 'Bienes en una operación en cadena', goods_distance_sale_imported: 'Venta a distancia de bienes importados',
    goods_distance_sale_intra_eu: 'Venta a distancia intracomunitaria de bienes', goods_installed: 'Bienes instalados o montados',
    goods_on_board: 'Bienes a bordo de un buque, avión o tren', goods_transport: 'Bienes expedidos o transportados',
    goods_transport_intra_eu: 'Transporte intracomunitario de bienes', immovable_property: 'Servicio relacionado con un inmueble',
    immovable_property_transfer: 'Transmisión de un inmueble', intermediary: 'Intermediario',
    listed_service_non_eu_consumer: 'Servicio de la lista a un consumidor fuera de la UE', passenger_transport: 'Transporte de pasajeros',
    restaurant_catering: 'Restauración o catering', restaurant_catering_on_board: 'Restauración o catering a bordo',
    transport_hire: 'Arrendamiento de un medio de transporte', travel_agent_margin: 'Agencia de viajes (régimen especial)',
    use_and_enjoyment: 'Utilización o explotación efectivas', work_on_movable_property: 'Trabajos sobre bienes muebles',
  },
  withholdingApplies: (r, b, a) => `Por el comprador: ${r} % de ${b} = ${a}`,
  withholdingNone: 'Sin retención',
  authority: { 'PT-AT': 'a la Autoridad Tributaria de Portugal (AT)' },
  reportAccepted: (a, t) => `Comunicado ${a}; aceptado el ${t}, según el emisor`,
  promise: {
    correct: 'El emisor declara que el tratamiento del IVA es correcto según la ley vigente cuando se devengó el IVA, para los hechos que indica este comprobante. No vincula a la administración tributaria.',
    provisional: 'Provisional: el tratamiento del IVA aún puede cambiar.',
  },
  terms: 'Condiciones',
  noDecision: 'Sin decisión de IVA: el IVA está en los documentos que este paga.',
  aContrario: '(a contrario)',
  art: 'art.',
  euAct: { dir: 'Directiva', reg: 'Reglamento', reg_impl: 'Reglamento de Ejecución', dec: 'Decisión', dec_impl: 'Decisión de Ejecución' },
  receiptOnly: 'Esta página muestra solo el comprobante. El propio documento es el registro legal.',
  download: 'Descargar el archivo del comprobante',
  downloadStamp: 'Descargar el sello de tiempo',
  notReady: 'El comprobante de este documento aún no está listo. Aparecerá aquí solo: esta página vuelve a comprobarlo cada minuto.',
  notFound: 'Ningún comprobante tiene esta dirección. Comprueba la dirección en tu documento.',
  unreadable: 'No se puede leer este comprobante ahora. Esta página vuelve a comprobarlo cada minuto.',
  notFoundTitle: 'Ningún comprobante aquí',
  engine: {
    name: (id, version) => `Motor ${id} ${version}`,
    tested: (level, company, day) => `Conjuntos de pruebas de IVA OBT, nivel ${level} (probado por ${company}, ${day})`,
    notTested: 'No probado con los conjuntos de pruebas de IVA OBT en esta versión',
    passes: (pack, version) => `${pack} ${version}: superado`,
    part: (pack, version, passed, cases) => `${pack} ${version}: ${passed} de ${cases}`,
    earlier: '(una versión anterior)',
    pack: { 'eu-core': 'Núcleo UE', 'eu-commission': 'Ejemplos de la Comisión Europea', honesty: 'Honestidad' },
  },
};

export const RECEIPT_PAGE_WORDS: Readonly<Record<PageLang, ReceiptPageWords>> = { en, pt, es };

/**
 * What a person calls a VAT test set: its own name, or, for a set named by a country's two letters, the country's name in
 * the language of `locale`. So a new country needs no entry here. An id that is neither is shown as it is.
 */
export function testSetName(own: Readonly<Record<string, string>>, id: string, locale: string): string {
  if (Object.hasOwn(own, id)) return own[id];
  return /^[a-z]{2}$/.test(id) ? new Intl.DisplayNames([locale], { type: 'region' }).of(id.toUpperCase()) ?? id : id;
}

