/**
 * Gramática do mediquês.
 *
 * Nome de cirurgia parece difícil, mas é montado com peças gregas e latinas:
 * colecist (vesícula) + ectomia (tirar). Com umas duzentas peças dá para ler
 * os 3.384 nomes do Rol ao contrário, em português de gente. Serve para duas
 * coisas: a busca acha "tirar a vesícula" sem ninguém escrever esse sinônimo,
 * e a página mostra o que cada pedaço da palavra quer dizer.
 */
import { palavras, semAcento } from "./texto.ts";

export interface Peca {
  /** O pedaço do jeito que está escrito no nome oficial. */
  pedaco: string;
  /** O que quer dizer. Vazio quando é só vogal de ligação. */
  quer: string;
}

/** Fim da palavra: a ação. A primeira frase é a que aparece na página; as outras ajudam a busca. */
const ACOES: Record<string, string> = {
  ectomia: "retirar|tirar remover retirada remocao cirurgia operar",
  ostomia: "abrir uma passagem|cirurgia abertura",
  tomia: "cortar para abrir|cirurgia abrir corte",
  plastia: "refazer ou corrigir|plastica corrigir correcao cirurgia reparar consertar",
  rafia: "costurar|costura sutura fechar cirurgia",
  scopia: "olhar por dentro com câmera|camera video olhar exame",
  grafia: "imagem|exame imagem foto",
  grama: "registro em gráfico|exame registro",
  metria: "medir|exame medida",
  pexia: "prender no lugar|cirurgia fixar",
  centese: "furar com agulha para tirar líquido|puncao agulha furar liquido",
  tripsia: "quebrar em pedaços|quebrar pedra laser",
  dese: "travar a articulação|fixar travar parafuso cirurgia",
  terapia: "tratamento|tratamento",
  patia: "doença|doenca",
  algia: "dor|dor",
  lise: "soltar ou desfazer|soltar desfazer",
  tripse: "quebrar em pedaços|quebrar",
  clise: "aplicar líquido|",
};

/** Começo e meio da palavra: a parte do corpo ou o problema. */
const PARTES: Record<string, string> = {
  colecist: "vesícula|vesicula biliar pedra",
  coledoc: "canal da bile|bile vesicula",
  colangi: "canais da bile|bile vesicula",
  colan: "canais da bile|bile vesicula",
  hister: "útero|utero",
  miometri: "músculo do útero|utero",
  endometri: "parede de dentro do útero|utero",
  metro: "útero|utero",
  apendic: "apêndice|apendice apendicite",
  gastr: "estômago|estomago",
  duoden: "começo do intestino|intestino",
  enter: "intestino|intestino",
  jejun: "intestino fino|intestino",
  ile: "fim do intestino fino|intestino",
  colono: "intestino grosso|intestino",
  colo: "intestino grosso|intestino",
  col: "intestino grosso|intestino",
  hemicol: "metade do intestino grosso|intestino",
  sigmoid: "fim do intestino grosso|intestino",
  ret: "reto|reto intestino anus",
  proct: "reto e ânus|reto anus",
  anu: "ânus|anus",
  esfincter: "músculo que fecha o ânus ou a bexiga|",
  hemorroid: "hemorroida|hemorroida",
  nefr: "rim|rim renal",
  piel: "parte de dentro do rim|rim",
  ureter: "canal do rim até a bexiga|ureter rim",
  uretr: "canal por onde sai a urina|uretra urina xixi",
  cist: "bexiga|bexiga",
  vesic: "bexiga|bexiga",
  uro: "urina|urina xixi",
  prostat: "próstata|prostata",
  vesicul: "vesícula seminal|",
  orqui: "testículo|testiculo saco",
  epididim: "canal do testículo|testiculo",
  vas: "canal do esperma|vasectomia esperma",
  post: "pele do pênis|fimose penis pele prepucio",
  hidrocel: "água no testículo|testiculo saco",
  varicocel: "varizes do testículo|testiculo varizes",
  ovari: "ovário|ovario",
  oofor: "ovário|ovario",
  salping: "trompas|trompa trompas",
  anex: "ovários e trompas|ovario trompa",
  mastec: "mama|mama seio peito",
  mast: "mama|mama seio peito",
  mam: "mama|mama seio peito",
  colp: "vagina|vagina",
  vulv: "vulva|vulva vagina",
  perine: "períneo|",
  episi: "corte do parto|parto",
  amnio: "bolsa da gravidez|gravidez bebe liquido",
  cardio: "coração|coracao",
  cardi: "coração|coracao",
  miocard: "músculo do coração|coracao",
  pericard: "capa do coração|coracao",
  valv: "válvula do coração|valvula coracao",
  coronari: "artérias do coração|coracao arteria",
  angi: "vasos de sangue|veia arteria vaso",
  arteri: "artéria|arteria vaso",
  aort: "aorta|arteria",
  endarter: "parte de dentro da artéria|arteria entupida",
  tromb: "coágulo|coagulo trombose",
  embol: "coágulo que se solta|coagulo",
  fleb: "veia|veia",
  safen: "veia safena|veia varizes perna",
  linfaden: "ínguas|ingua ganglio linfonodo",
  linf: "gânglios|ingua ganglio",
  crani: "crânio|cabeca cranio",
  encefal: "cérebro|cerebro cabeca",
  ventricul: "ventrículo|",
  neur: "nervo|nervo",
  rizo: "raiz do nervo|nervo coluna",
  lamin: "osso da coluna|coluna",
  disc: "disco da coluna|coluna disco hernia",
  mielo: "medula|medula coluna",
  miel: "medula|medula",
  vertebr: "coluna|coluna",
  artr: "articulação|articulacao junta",
  menisc: "menisco do joelho|joelho menisco",
  patel: "patela, no joelho|joelho",
  sinov: "capa da articulação|articulacao junta",
  osteo: "osso|osso",
  oste: "osso|osso",
  tendi: "tendão|tendao",
  teno: "tendão|tendao",
  ten: "tendão|tendao",
  miom: "mioma|mioma utero",
  mio: "músculo|musculo",
  fasci: "capa do músculo|",
  amput: "retirar um membro|amputar cortar membro",
  tireoid: "tireoide|tireoide garganta pescoco",
  paratireoid: "glândulas ao lado da tireoide|",
  adenoid: "adenoide|adenoide carne esponjosa nariz",
  amigdal: "amígdala|amigdala garganta",
  tonsil: "amígdala|amigdala garganta",
  aden: "glândula|adenoide glandula",
  sept: "parede do nariz|septo nariz desvio",
  rino: "nariz|nariz",
  rin: "nariz|nariz",
  turbin: "carne do nariz|nariz corneto carne esponjosa",
  sinus: "seios da face|sinusite nariz",
  laring: "laringe|garganta voz corda vocal",
  faring: "faringe|garganta",
  traque: "traqueia|traqueia garganta respirar",
  bronc: "brônquios|bronquio pulmao",
  pneum: "pulmão|pulmao",
  lob: "pedaço do pulmão|pulmao",
  pleur: "capa do pulmão|pulmao pleura",
  torac: "tórax|torax peito",
  tora: "tórax|torax peito",
  esofag: "esôfago|esofago",
  hepat: "fígado|figado",
  pancreat: "pâncreas|pancreas",
  esplen: "baço|baco",
  herni: "hérnia|hernia",
  lapar: "barriga|barriga abdome",
  celio: "barriga|barriga abdome",
  abdomin: "barriga|barriga",
  derm: "pele|pele",
  dermat: "pele|pele",
  onic: "unha|unha",
  lip: "gordura|gordura",
  blefar: "pálpebra|palpebra olho",
  dacrio: "canal da lágrima|lagrima olho",
  facect: "catarata|catarata olho",
  faco: "lente do olho|catarata olho",
  trabecul: "canal de saída do líquido do olho|glaucoma olho",
  vitr: "gel de dentro do olho|olho",
  retino: "fundo do olho|olho retina fundo",
  cerat: "córnea|cornea olho",
  conjuntiv: "conjuntiva|olho",
  irid: "íris|iris olho",
  oftalm: "olho|olho vista",
  oto: "ouvido|ouvido",
  timpan: "tímpano|timpano ouvido",
  mastoid: "osso atrás do ouvido|ouvido",
  audio: "audição|ouvido escutar audicao",
  gloss: "língua|lingua",
  frenul: "freio|freio freno",
  gengiv: "gengiva|gengiva",
  odont: "dente|dente",
  dont: "dente|dente arrancar",
  endodont: "canal do dente|canal dente",
  pulpo: "polpa do dente|canal dente",
  pulp: "polpa do dente|canal dente",
  alveol: "osso do dente|dente",
  apic: "ponta da raiz do dente|dente raiz",
  mandibul: "mandíbula|mandibula queixo",
  maxil: "maxilar|maxilar",
  polip: "pólipo|polipo",
  lit: "pedra|pedra calculo",
  mamo: "mama|mama seio peito",
  dens: "densidade|",
  ergo: "esforço|esteira esforco",
  espiro: "respiração|pulmao respirar soprar",
  poli: "vários|",
  sono: "sono|sono dormir",
  cintilo: "contraste radioativo|contraste",
  cineangio: "filme dos vasos|",
  eco: "som|ultrassom",
  ultrasso: "som|ultrassom",
  tomo: "corte|",
  radio: "raio x|raio x",
  eletro: "sinal elétrico|",
  video: "câmera|camera video",
  micro: "microscópio|",
  peri: "em volta|",
  endo: "por dentro|",
  trans: "através|",
  retro: "atrás|",
  sub: "embaixo|",
  bi: "dois|",
  hemi: "metade|metade",
  quimio: "remédio contra o câncer|quimio cancer",
  imuno: "defesa do corpo|",
  hemo: "sangue|sangue",
  hemat: "sangue|sangue",
  vago: "nervo vago|nervo",
  fistul: "canal que não devia existir|fistula",
  papil: "papila|",
  mano: "pressão|pressao",
  parotid: "glândula de saliva perto da orelha|saliva parotida",
  etmoid: "osso atrás do nariz|sinusite nariz",
  esfenoid: "osso atrás do nariz|sinusite nariz",
  epifisi: "ponta do osso em crescimento|osso",
  segment: "um pedaço|",
  quadrant: "um quarto da mama|mama",
  pletismo: "volume|",
  canto: "canto do olho|olho",
  queil: "lábio|labio boca",
  palat: "céu da boca|ceu boca",
  nodul: "caroço|nodulo caroco",
  capsul: "capa|",
  antr: "saída do seio da face|sinusite",
  cost: "costela|costela",
  cord: "corda ou cordão|",
  metastas: "câncer que se espalhou|cancer",
  mediastin: "meio do peito|peito",
  tim: "timo, no peito|",
  pilor: "saída do estômago|estomago",
  oment: "gordura da barriga|",
  meat: "saída do canal da urina|uretra",
  simpat: "nervos do suor|suor nervo",
  oxi: "oxigênio|oxigenio",
  gaso: "gases do sangue|oxigenio sangue",
  mucos: "camada de dentro|",
  cito: "células|celula",
  colpocito: "células do colo do útero|preventivo papanicolau utero vagina",
  caverno: "pênis|penis",
  nistagmo: "movimento do olho|tontura labirintite",
  cicatr: "cicatriz|cicatriz",
  matric: "raiz da unha|unha",
  brid: "aderência|",
  condro: "cartilagem|cartilagem",
  burs: "bolsa da articulação|bursite",
  ligament: "ligamento|ligamento",
  fissur: "fissura|fissura anus",
  esterno: "osso do peito|peito",
  tarso: "borda da pálpebra|olho palpebra",
  gonio: "ângulo do olho|glaucoma olho",
  estaped: "ossinho do ouvido|ouvido surdez",
  cine: "filme|",
  membran: "membrana|",
  cervic: "pescoço|pescoco",
  dacriocist: "saco da lágrima|lagrima olho",
  diverticul: "divertículo|",
  lomb: "parte de baixo das costas|costas",
  goni: "ângulo|",
  crio: "frio|",
  ren: "rim|rim",
  dermo: "pele|pele",
  esteno: "aperto|",
  dopler: "som que mostra o sangue passando|",
  doppler: "som que mostra o sangue passando|",
};

/** Palavras que se explicam inteiras: "vesical" é da bexiga, "exérese" é retirada. */
const INTEIRAS: Record<string, string> = {
  vesical: "da bexiga|bexiga",
  renal: "do rim|rim",
  renais: "dos rins|rim",
  hepatico: "do fígado|figado",
  hepatica: "do fígado|figado",
  gastrico: "do estômago|estomago",
  gastrica: "do estômago|estomago",
  cardiaco: "do coração|coracao",
  cardiaca: "do coração|coracao",
  coronario: "do coração|coracao",
  coronariana: "do coração|coracao",
  miocardio: "músculo do coração|coracao",
  miocardica: "do músculo do coração|coracao",
  pulmonar: "do pulmão|pulmao",
  uterino: "do útero|utero",
  uterina: "do útero|utero",
  intrauterino: "dentro do útero|utero",
  ovariano: "do ovário|ovario",
  tubaria: "das trompas|trompa ligadura",
  mamaria: "da mama|mama seio peito",
  mamario: "da mama|mama seio peito",
  cutaneo: "da pele|pele",
  cutanea: "da pele|pele",
  osseo: "do osso|osso",
  ossea: "do osso|osso",
  dentario: "do dente|dente",
  dentaria: "do dente|dente",
  facectomia: "tirar a catarata|catarata cirurgia olho tirar operar",
  facoemulsificacao: "desmanchar a catarata com ultrassom|catarata olho",
  ocular: "do olho|olho",
  intraocular: "dentro do olho|olho",
  corneana: "da córnea|olho cornea",
  palpebral: "da pálpebra|palpebra olho",
  nasal: "do nariz|nariz",
  paranasais: "em volta do nariz|sinusite face",
  auricular: "da orelha|orelha",
  vertebral: "da coluna|coluna",
  lombar: "da parte de baixo das costas|coluna costas",
  lombo: "parte de baixo das costas|coluna costas",
  sacra: "do fim da coluna|coluna costas",
  dorsal: "do meio das costas|coluna costas",
  cervical: "do pescoço|pescoco",
  coxofemoral: "do quadril|quadril",
  femoral: "da coxa|coxa perna",
  escapuloumeral: "do ombro|ombro",
  quirodactilo: "dedo da mão|dedo mao",
  quirodactilos: "dedos da mão|dedo mao",
  pododactilo: "dedo do pé|dedo pe",
  pododactilos: "dedos do pé|dedo pe",
  carpo: "punho|punho mao",
  carpiano: "do punho|punho mao",
  halux: "dedão do pé|dedao pe joanete",
  hallux: "dedão do pé|dedao pe joanete",
  calcaneo: "calcanhar|calcanhar pe",
  umeral: "do braço|braco",
  cranio: "cabeça|cabeca",
  encefalo: "cérebro|cerebro cabeca",
  cerebral: "do cérebro|cerebro cabeca",
  abdominal: "da barriga|barriga",
  abdome: "barriga|barriga",
  torax: "peito|peito pulmao",
  tireoide: "tireoide|pescoco garganta",
  venoso: "das veias|veia",
  venosa: "das veias|veia",
  varizes: "veias dilatadas|veia perna vasinho",
  biliar: "da bile|vesicula",
  prostatica: "da próstata|prostata",
  neoplasia: "câncer|cancer tumor",
  neoplasias: "câncer|cancer tumor",
  oncologico: "de câncer|cancer tumor",
  antineoplasica: "contra o câncer|cancer quimio",
  psicologo: "psicólogo|terapia psicologa",
  fisioterapeuta: "fisioterapeuta|fisioterapia fisio",
  fonoaudiologo: "fonoaudiólogo|fono fonoaudiologia",
  nutricionista: "nutricionista|nutricao dieta",
  sorologia: "exame de sangue que procura anticorpos|exame sangue",
  glicose: "açúcar no sangue|acucar glicemia diabetes",
  creatinina: "exame do rim|rim",
  eritrograma: "glóbulos vermelhos|sangue",
  profilaxia: "limpeza e prevenção|limpeza prevencao",
  exerese: "retirada|tirar retirar remover remocao",
  resseccao: "retirada|tirar retirar remover remocao cirurgia",
  excisao: "retirada|tirar retirar remover remocao",
  exodontia: "arrancar o dente|arrancar tirar extrair extracao dente",
  sutura: "costura|costurar pontos ponto",
  drenagem: "tirar líquido|tirar liquido pus",
  biopsia: "tirar um pedacinho para examinar|biopsia pedaco",
  puncao: "furar com agulha|agulha furar",
  percutanea: "pela pele, sem corte|",
  laqueadura: "ligar as trompas|ligar trompas ligadura",
  paracentese: "tirar líquido da barriga com agulha|barriga agua liquido",
  parto: "nascimento do bebê|nascer bebe",
  cesariano: "cesárea|cesarea cesaria",
  colpocitologico: "exame das células do colo do útero|preventivo papanicolau",
  incruenta: "sem cirurgia|sem cirurgia corte",
  reducao: "pôr de volta no lugar|lugar colocar voltar",
  fratura: "osso quebrado|osso quebrado quebrar quebrou",
  fraturas: "ossos quebrados|osso quebrado quebrar quebrou",
  luxacao: "osso fora do lugar|deslocado deslocou fora lugar",
  luxacoes: "ossos fora do lugar|deslocado deslocou fora lugar",
  pseudartrose: "osso que não colou|osso colou quebrado",
  pseudartroses: "ossos que não colaram|osso colou quebrado",
  cirurgico: "com cirurgia|cirurgia operar operacao",
  cirurgica: "com cirurgia|cirurgia operar operacao",
  laparoscopica: "por vídeo, com furinhos|video furinhos",
  laparoscopico: "por vídeo, com furinhos|video furinhos",
  endoscopica: "com câmera, por dentro|camera video endoscopia",
  endoscopico: "com câmera, por dentro|camera video endoscopia",
  tumor: "tumor|cancer caroco",
  tumores: "tumores|cancer caroco",
  fistula: "canal que não devia existir|",
  abscesso: "bolsa de pus|pus",
  dosagem: "medir a quantidade no sangue|exame sangue",
  anticorpos: "defesa que o corpo criou|exame sangue",
  antigeno: "sinal do vírus ou da bactéria|exame",
  hemacias: "glóbulos vermelhos|sangue",
  leucocitos: "glóbulos brancos|sangue",
  plaquetas: "plaquetas|sangue",
  hemoglobina: "hemoglobina|sangue",
  excretora: "do caminho da urina|urina",
  retalho: "pedaço levantado para cobrir|pele corte gengiva",
  retalhos: "pedaços levantados para cobrir|pele corte",
  enxerto: "pedaço transplantado|pele osso",
  protese: "peça no lugar de uma parte do corpo|protese",
  cicatricial: "da cicatriz|cicatriz",
  cicatrizes: "cicatrizes|cicatriz",
  retracao: "pele ou músculo repuxado|repuxar repuxado repuxando",
  escleroterapia: "secar com injeção|secar injecao",
  esclerosante: "que seca|secar injecao",
  esclerose: "secar com injeção|secar injecao",
  percutaneo: "pela pele, sem corte|agulha",
  aspirativa: "que puxa com agulha|agulha puncao",
  braquiterapia: "radioterapia por dentro|radioterapia radio cancer",
  embolizacao: "entupir o vaso de propósito|entupir fechar vaso",
  ablacao: "queimar ou congelar o ponto doente|queimar",
  radiofrequencia: "calor|queimar",
  cauterizacao: "queimar para fechar|queimar",
  criocirurgia: "congelar para tirar|congelar queimar",
  estenose: "canal apertado|estreito apertado entupido",
  dilatacao: "alargar|alargar abrir",
  aneurisma: "vaso dilatado|aneurisma",
  epistaxe: "sangramento do nariz|sangramento nariz sangrando",
  hemorragia: "sangramento|sangramento sangrando",
  osteomielite: "infecção no osso|infeccao osso",
  amputacao: "retirar um membro|amputar cortar membro",
  desarticulacao: "retirar um membro na junta|amputar",
  tenorrafia: "costurar o tendão|tendao costurar",
  esvaziamento: "tirar os gânglios|ingua ganglio linfonodo",
  ligadura: "amarrar|amarrar ligar",
  maxilo: "do maxilar|maxilar rosto boca",
  maxilar: "do maxilar|maxilar rosto",
  mandibular: "da mandíbula|mandibula queixo rosto",
  intermaxilar: "entre os maxilares|maxilar mandibula",
  facial: "do rosto|rosto face",
  craniofacial: "da cabeça e do rosto|cabeca rosto",
  atm: "junta do queixo|queixo mandibula",
  temporomandibular: "junta do queixo|queixo mandibula",
  temporomandibulares: "junta do queixo|queixo mandibula",
  orbita: "osso em volta do olho|olho",
  auditivo: "do ouvido|ouvido",
  auditiva: "do ouvido|ouvido",
  otoacusticas: "do ouvido|ouvido",
  pavilhao: "orelha|orelha",
  toracica: "do peito|peito",
  toracico: "do peito|peito",
  pleural: "da capa do pulmão|pulmao",
  bronquica: "dos brônquios|pulmao",
  traqueal: "da traqueia|garganta",
  respiratorio: "da respiração|respirar pulmao",
  retal: "do reto|reto anus",
  anorretal: "do reto e do ânus|reto anus",
  intestinal: "do intestino|intestino",
  esofagica: "do esôfago|esofago",
  peritoneal: "de dentro da barriga|barriga",
  pelvica: "da pelve|bacia pelve",
  pelve: "parte de baixo da barriga|bacia",
  perineal: "do períneo|",
  uretral: "da uretra|uretra xixi urina",
  urinaria: "da urina|urina xixi",
  incontinencia: "perda de xixi sem querer|segurar xixi urina escapa",
  escrotal: "do saco|saco testiculo",
  testicular: "do testículo|testiculo saco",
  vaginal: "da vagina|vagina",
  endovaginal: "por dentro da vagina|transvaginal vagina",
  obstetrica: "da gravidez|gravidez gestante gravida bebe",
  fetal: "do bebê na barriga|bebe gravidez barriga",
  gestante: "grávida|gravida gravidez",
  gestantes: "grávidas|gravida gravidez",
  neonato: "recém-nascido|bebe recem nascido",
  valvar: "da válvula do coração|valvula coracao",
  atrial: "da parte de cima do coração|coracao",
  ventricular: "da parte de baixo do coração|coracao",
  cardiologico: "do coração|coracao",
  cardiologica: "do coração|coracao",
  cardiovascular: "do coração e dos vasos|coracao",
  arritmia: "coração fora do ritmo|coracao",
  arterial: "das artérias|arteria",
  vascular: "dos vasos de sangue|vaso veia arteria",
  liquorica: "do líquido da espinha|liquor espinha",
  lcr: "líquido da espinha|liquor espinha",
  medula: "medula|osso coluna",
  neurologica: "do cérebro e dos nervos|cerebro nervo",
  oncotica: "de câncer|cancer",
  oncologica: "de câncer|cancer",
  neoplasica: "de câncer|cancer",
  metastases: "câncer que se espalhou|cancer espalhou",
  antianginogenico: "contra vasos novos no olho|olho injecao",
  intravitreo: "dentro do olho|olho injecao",
  biliodigestiva: "ligação da bile com o intestino|ligacao bile intestino",
  hepatite: "infecção do fígado|figado",
  cardiolipina: "exame ligado a trombose|trombose",
  anestesia: "anestesia|anestesia dormir",
  cateter: "tubinho|sonda tubo",
  sonda: "tubinho|sonda tubo",
  dreno: "tubinho para escorrer|tubo",
  imobilizacao: "parar o movimento com gesso ou tala|gesso tala",
  imobilizacoes: "parar o movimento com gesso ou tala|gesso tala",
  aparelhos: "gesso|gesso",
  rotura: "rompimento|rompido rompeu ruptura",
  roturas: "rompimentos|rompido rompeu ruptura",
  ligamentares: "dos ligamentos|ligamento",
  tendinosa: "do tendão|tendao",
  muscular: "do músculo|musculo",
  tendao: "tendão|tendao",
  bursas: "bolsas da articulação|bursite",
  hematoma: "sangue acumulado|sangue roxo",
  salivar: "da saliva|saliva boca",
  salivares: "da saliva|saliva boca",
  calculo: "pedra|pedra",
  labirintica: "do labirinto|labirintite tontura",
  polissonografia: "exame do sono|sono dormir apneia ronco exame",
  domiciliar: "em casa|casa",
  domicilio: "em casa|casa",
  enfermagem: "enfermagem|enfermeira enfermeiro",
  odontologica: "do dentista|dentista dente",
  ortodontico: "aparelho de dente|aparelho dente dentes",
  ungueal: "da unha|unha",
  verrugas: "verrugas|verruga",
  cutaneas: "da pele|pele",
  dermatologica: "da pele|pele",
  queimaduras: "queimaduras|queimado queimadura",
  hidroterapia: "fisioterapia na água|piscina agua",
  aquatica: "na água|piscina agua",
  helicobacter: "bactéria do estômago|bacteria estomago",
  coprologico: "das fezes|fezes coco",
  inflamatoria: "contra a inflamação|inflamacao",
  antiinflamatoria: "contra a inflamação|inflamacao",
  densitometria: "medir a densidade do osso|osteoporose osso medir densidade",
  articular: "da articulação|articulacao junta joelho ombro tornozelo quadril cotovelo punho",
  digestiva: "do estômago e do intestino|estomago",
  ecg: "eletrocardiograma|coracao eletrocardiograma",
  eeg: "eletroencefalograma|cerebro cabeca",
  umero: "osso do braço|braco osso",
  radio: "osso do antebraço|antebraco braco osso",
  ulna: "osso do antebraço|antebraco braco osso",
  femur: "osso da coxa|coxa perna osso",
  tibia: "osso da canela|canela perna osso",
  fibula: "osso fino da perna|perna osso",
  clavicula: "osso do ombro|ombro osso",
  escapula: "osso das costas, no ombro|ombro osso",
  patela: "osso do joelho|joelho osso",
  acetabulo: "encaixe do quadril|quadril bacia",
  talus: "osso do tornozelo|tornozelo pe",
  maleolo: "osso do tornozelo|tornozelo",
  metacarpo: "osso da mão|mao osso",
  metacarpiano: "da mão|mao osso",
  metatarso: "osso do pé|pe osso",
  falange: "osso do dedo|dedo osso",
  falanges: "ossos do dedo|dedo osso",
  restauracao: "conserto do dente|dente obturacao carie",
  apicetomia: "tirar a ponta da raiz do dente|dente raiz",
  septo: "parede do nariz|nariz desvio",
  colo: "colo do útero|utero",
};

/** Capítulo da lista também diz a parte do corpo: "Membros superiores" é braço e mão. */
const LUGARES: Record<string, string> = {
  "membros superiores": "braco mao antebraco cotovelo punho dedo",
  "membros inferiores": "perna pe coxa joelho tornozelo",
  "cintura pelvica": "quadril bacia",
  "articulacao escapulo umeral e cintura escapular": "ombro",
  "coluna vertebral": "coluna costas",
  "parede toracica": "peito costela",
  "seios paranasais": "sinusite rosto nariz",
  "olhos": "olho vista",
  "abdome parede e cavidade": "barriga",
};

interface Entrada {
  mostra: string;
  busca: string[];
}

function ler(valor: string): Entrada {
  const [mostra = "", busca = ""] = valor.split("|");
  return { mostra, busca: busca.split(" ").filter(Boolean) };
}

function tabela(origem: Record<string, string>): Map<string, Entrada> {
  return new Map(Object.entries(origem).map(([k, v]) => [semAcento(k), ler(v)]));
}

const acoes = tabela(ACOES);
const partes = tabela(PARTES);
const inteiras = tabela(INTEIRAS);
const acoesPorTamanho = [...acoes.keys()].sort((a, b) => b.length - a.length);
const partesPorTamanho = [...partes.keys()].sort((a, b) => b.length - a.length);

interface Leitura {
  pecas: Peca[];
  busca: string[];
}

/** Quebra uma palavra em peças conhecidas. Devolve null quando não reconhece nada que valha contar. */
export function lerPalavra(original: string): Leitura | null {
  const p = semAcento(original);
  const inteira = inteiras.get(p);
  if (inteira) return { pecas: [{ pedaco: original, quer: inteira.mostra }], busca: inteira.busca };
  if (p.length < 7) return null;

  const semPlural = p.replace(/s$/, "");
  const acao = acoesPorTamanho.find((a) => semPlural.endsWith(a) && semPlural.length - a.length >= 3);
  if (!acao) return null;
  let inicioAcao = semPlural.length - acao.length;
  // consoante dobrada na emenda pertence à peça da direita: blefaro|rrafia
  if (p[inicioAcao - 1] === p[inicioAcao]) inicioAcao--;

  const pecas: Peca[] = [];
  const busca = [...acoes.get(acao)!.busca];
  let i = 0;
  let reconhecidas = 0;
  let solto = "";
  while (i < inicioAcao) {
    const comeca = (de: number) => partesPorTamanho.find((x) => p.slice(de, inicioAcao).startsWith(x));
    let dobra = 0;
    let parte = comeca(i);
    if (!parte && p[i] === p[i + 1]) {
      dobra = 1;
      parte = comeca(i + 1);
    }
    if (!parte) {
      solto += original[i];
      i++;
      continue;
    }
    if (solto) pecas.push({ pedaco: solto, quer: "" });
    solto = "";
    let fim = i + dobra + parte.length;
    // vogal de ligação fica com a peça da esquerda: colecist|o
    while (fim < inicioAcao && /[aeiou]/.test(p[fim]!) && !comeca(fim)) fim++;
    const entrada = partes.get(parte)!;
    pecas.push({ pedaco: original.slice(i, fim), quer: entrada.mostra });
    busca.push(...entrada.busca);
    reconhecidas++;
    i = fim;
  }
  if (!reconhecidas || solto.length > 3) return null;
  if (solto) pecas.push({ pedaco: solto, quer: "" });
  pecas.push({ pedaco: original.slice(inicioAcao), quer: acoes.get(acao)!.mostra });
  return { pecas, busca };
}

/** Palavras do dia a dia escondidas dentro do nome oficial. */
export function traduzirParaBusca(nome: string): string[] {
  const saida = new Set<string>();
  const inteiro = palavras(nome).join(" ");
  for (const [lugar, partes] of Object.entries(LUGARES)) if (inteiro.includes(lugar)) for (const b of partes.split(" ")) saida.add(b);
  for (const p of palavras(nome)) for (const b of lerPalavra(p)?.busca ?? []) saida.add(b);
  return [...saida];
}

export function traduzirLugar(subgrupo: string): string {
  return LUGARES[palavras(subgrupo).join(" ")] ?? "";
}

/** Só as palavras do nome que vale a pena explicar, na ordem em que aparecem. */
export function explicarNome(nome: string): { palavra: string; pecas: Peca[] }[] {
  const vistas = new Set<string>();
  const saida: { palavra: string; pecas: Peca[] }[] = [];
  for (const palavra of nome.match(/[\p{L}]+/gu) ?? []) {
    const k = semAcento(palavra);
    if (vistas.has(k)) continue;
    vistas.add(k);
    const lida = lerPalavra(palavra);
    if (lida && lida.pecas.some((x) => x.quer)) saida.push({ palavra, pecas: lida.pecas });
  }
  return saida;
}
