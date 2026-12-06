export type SimulatorMeta = {
  slug: string;
  title: string;
  description: string;
  subject: 'mat' | 'fq';
  levels: string;
  // Temas donde se muestra: cursos y palabras clave del slug/título del tema
  subjectIds: string[];
  keywords: string[];
};

export const SIMULATORS: SimulatorMeta[] = [
  {
    slug: 'parabola',
    title: 'La parábola y la ecuación de 2º grado',
    description:
      'Mueve a, b y c y mira cómo cambian la parábola, el vértice, las raíces y el discriminante.',
    subject: 'mat',
    levels: '3.º y 4.º ESO',
    subjectIds: ['mat-3eso', 'mat-4eso'],
    keywords: ['ecuacion', 'funcion'],
  },
    {
    slug: 'recta',
    title: 'La recta y la pendiente',
    description:
      'Mueve m y n y observa cómo cambian la inclinación, el corte con los ejes y el crecimiento de la recta.',
    subject: 'mat',
    levels: '2.º, 3.º y 4.º ESO',
    subjectIds: ['mat-2eso', 'mat-3eso', 'mat-4eso'],
    keywords: ['funcion', 'grafica'],
  },

    {
    slug: 'circunferencia-goniometrica',
    title: 'La circunferencia goniométrica',
    description:
      'Arrastra el ángulo y observa en vivo el seno, el coseno y la tangente, junto a sus gráficas.',
    subject: 'mat',
    levels: '4.º ESO y 1.º Bachillerato',
    subjectIds: ['mat-4eso', 'mat-1bach'],
    keywords: ['trigonometr'],
  },

    {
    slug: 'pitagoras',
    title: 'El teorema de Pitágoras',
    description:
      'Cuadrados sobre los lados, demostración animada, una escalera apoyada y la distancia entre dos puntos.',
    subject: 'mat',
    levels: '1.º a 4.º ESO',
    subjectIds: ['mat-1eso', 'mat-2eso', 'mat-3eso', 'mat-4eso'],
    keywords: ['pitagoras', 'geometr'],
  },
  {
    slug: 'sistemas-ecuaciones',
    title: 'Sistemas de ecuaciones e inecuaciones',
    description:
      'Resuelve y visualiza sistemas de 2 o 3 incógnitas, y las regiones solución de sus inecuaciones.',
    subject: 'mat',
    levels: '2.º a 4.º ESO y 1.º Bachillerato',
    subjectIds: ['mat-2eso', 'mat-3eso', 'mat-4eso', 'mat-1bach'],
    keywords: ['sistema', 'inecuacion'],
  },

    {
    slug: 'estadistica-probabilidad',
    title: 'Estadística y probabilidad',
    description:
      'Analiza tus propios datos (media, mediana, moda, histograma, caja) y lanza monedas y dados para ver la ley de los grandes números.',
    subject: 'mat',
    levels: '1.º a 4.º ESO',
    subjectIds: ['mat-1eso', 'mat-2eso', 'mat-3eso', 'mat-4eso'],
    keywords: ['estadistic', 'probabilidad'],
  },

    {
    slug: 'derivadas',
    title: 'Derivadas y recta tangente',
    description:
      'Convierte una secante en tangente al acercar h a 0, calcula la pendiente y compara la función con su derivada.',
    subject: 'mat',
    levels: '1.º y 2.º Bachillerato',
    subjectIds: ['mat-1bach', 'mat-2bach', 'mat-1bachccss', 'mat-2bachccss'],
    keywords: ['derivad'],
  },
  {
    slug: 'intervalos',
    title: 'Intervalos en la recta real',
    description:
      'Dibuja intervalos abiertos, cerrados e infinitos y calcula uniones, intersecciones, diferencias y complementarios.',
    subject: 'mat',
    levels: '3.º ESO a 1.º Bachillerato',
    subjectIds: ['mat-3eso', 'mat-4eso', 'mat-1bach'],
    keywords: ['intervalo', 'real', 'racional'],
  },

    {
    slug: 'cinematica',
    title: 'MRU y MRUA: movimiento de un coche',
    description:
      'Anima un coche (o dos) y observa a la vez las gráficas de posición, velocidad y aceleración. Calcula cuándo se encuentran.',
    subject: 'fq',
    levels: '2.º ESO a 1.º Bachillerato',
    subjectIds: ['fq-2eso', 'fq-3eso', 'fq-4eso', 'fq-1bach'],
    keywords: ['cinematic', 'movimiento', 'velocidad'],
  },

    {
    slug: 'fracciones-porcentajes',
    title: 'Fracciones y porcentajes',
    description: 'Visualiza fracciones con barras y tartas, opera con ellas y descubre por qué subir y bajar un 20 % no devuelve el precio inicial.',
    subject: 'mat',
    levels: '1.º y 2.º ESO',
    subjectIds: ['mat-1eso', 'mat-2eso'],
    keywords: ['fraccion', 'porcentaje', 'decimal'],
  },
  {
    slug: 'transformaciones-funciones',
    title: 'Transformaciones de funciones, exponencial y logaritmo',
    description: 'Desplaza, estira y refleja funciones con a, b, h y k, y comprueba que la exponencial y el logaritmo son inversas.',
    subject: 'mat',
    levels: '4.º ESO y 1.º Bachillerato',
    subjectIds: ['mat-4eso', 'mat-1bach', 'mat-1bachccss'],
    keywords: ['funcion', 'logaritm', 'exponencial'],
  },
  {
    slug: 'integrales',
    title: 'Integrales y sumas de Riemann',
    description: 'Aproxima el área bajo una curva con rectángulos y trapecios, y mira cómo converge a la integral definida al aumentar n.',
    subject: 'mat',
    levels: '2.º Bachillerato',
    subjectIds: ['mat-2bach', 'mat-2bachccss'],
    keywords: ['integral'],
  },
  {
    slug: 'tales-semejanza',
    title: 'Teorema de Tales y semejanza',
    description: 'Comprueba las proporciones de Tales, la relación entre longitudes, áreas y volúmenes, y mide un árbol con su sombra.',
    subject: 'mat',
    levels: '2.º a 4.º ESO',
    subjectIds: ['mat-2eso', 'mat-3eso', 'mat-4eso'],
    keywords: ['tales', 'semejanza', 'geometr'],
  },
  {
    slug: 'cuerpos-geometricos',
    title: 'Cuerpos geométricos',
    description: 'Gira prismas, pirámides, cilindros, conos y esferas en 3D, mira su desarrollo plano y calcula áreas y volúmenes.',
    subject: 'mat',
    levels: '1.º a 4.º ESO',
    subjectIds: ['mat-1eso', 'mat-2eso', 'mat-3eso', 'mat-4eso'],
    keywords: ['cuerpo', 'volumen', 'geometr'],
  },

    {
    slug: 'atomo-bohr',
    title: 'El átomo de Bohr y los saltos cuánticos',
    description: 'Lanza fotones a un átomo: solo absorbe la energía exacta de un salto. Observa cómo emite luz al relajarse y construye su espectro.',
    subject: 'fq',
    levels: '3.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-3eso', 'fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['atom', 'estructura', 'bohr', 'espectro'],
  },
  {
    slug: 'hibridacion',
    title: 'Hibridación de orbitales sp, sp² y sp³',
    description: 'Mezcla orbitales s y p en 3D, mira los orbitales híbridos resultantes y relaciona la hibridación con la geometría molecular.',
    subject: 'fq',
    levels: '1.º y 2.º Bachillerato',
    subjectIds: ['fq-1bach', 'fq-2bach'],
    keywords: ['hibrid', 'enlace', 'organic', 'carbono', 'geometria'],
  },
  {
    slug: 'mecanismos-reaccion',
    title: 'Mecanismos de reacción y estado de transición',
    description: 'Avanza y retrocede en el tiempo para ver cómo se rompen y se forman los enlaces, con el estado de transición y el perfil de energía.',
    subject: 'fq',
    levels: '4.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['reaccion', 'cinetic', 'mecanismo', 'estequiometr', 'organic'],
  },

    {
    slug: 'gases-ideales',
    title: 'Gases ideales: Boyle, Charles, Gay-Lussac y Avogadro',
    description: 'Mueve el émbolo, calienta el gas o añade moles y mira cómo cambian las partículas y la presión según PV = nRT.',
    subject: 'fq',
    levels: '2.º ESO a 1.º Bachillerato',
    subjectIds: ['fq-2eso', 'fq-3eso', 'fq-4eso', 'fq-1bach'],
    keywords: ['gas', 'presion', 'estados', 'materia', 'termodinamic'],
  },
  {
    slug: 'circuitos-ohm',
    title: 'Circuitos eléctricos y ley de Ohm',
    description: 'Cambia la tensión y las resistencias en circuitos simples, en serie y en paralelo, y mira cómo se reparten tensión, corriente y potencia.',
    subject: 'fq',
    levels: '3.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-3eso', 'fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['electric', 'corriente', 'circuito', 'ohm'],
  },
  {
    slug: 'geometria-molecular',
    title: 'Geometría molecular y pares no enlazantes',
    description: 'Elige dominios de electrones y pares libres, gira la molécula en 3D y descubre su forma, ángulos, hibridación y polaridad (RPECV).',
    subject: 'fq',
    levels: '4.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['geometr', 'molecul', 'enlace', 'vsepr', 'rpecv'],
  },

    {
    slug: 'equilibrio-quimico',
    title: 'Equilibrio químico y principio de Le Châtelier',
    description: 'Perturba un equilibrio (concentraciones, volumen, temperatura, catalizador) y mira cómo se desplaza, con partículas, gráficas y Q frente a K.',
    subject: 'fq',
    levels: '2.º Bachillerato',
    subjectIds: ['fq-1bach', 'fq-2bach'],
    keywords: ['equilibrio', 'chatelier', 'reaccion', 'cinetic'],
  },

    {
    slug: 'pila',
    title: 'Pila galvánica y puente salino',
    description: 'Construye una pila con dos metales, cierra el circuito y mira cómo viajan los electrones por el hilo y los iones por el puente salino.',
    subject: 'fq',
    levels: '2.º Bachillerato',
    subjectIds: ['fq-1bach', 'fq-2bach'],
    keywords: ['pila', 'redox', 'electroquim', 'oxidacion', 'galvanic'],
  },
  {
    slug: 'tipos-de-enlace',
    title: 'Enlaces iónico, covalente y metálico',
    description: 'Elige dos átomos, acércalos y mira cómo se forma el enlace según la electronegatividad. Compara cómo se comportan los sólidos al golpearlos y conducir.',
    subject: 'fq',
    levels: '3.º ESO a 1.º Bachillerato',
    subjectIds: ['fq-3eso', 'fq-4eso', 'fq-1bach'],
    keywords: ['enlace', 'ionic', 'covalent', 'metalic', 'periodica'],
  },
  {
    slug: 'fuerzas-intermoleculares',
    title: 'Fuerzas intermoleculares',
    description: 'Dispersión, dipolo–dipolo, puente de hidrógeno e ion–dipolo: mira cómo actúan entre moléculas y cómo explican los puntos de ebullición.',
    subject: 'fq',
    levels: '4.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['intermolecular', 'enlace', 'disolucion', 'estados', 'materia'],
  },

    {
    slug: 'cinetica-colisiones',
    title: 'Cinética química: teoría de colisiones',
    description: 'Mira cómo chocan las partículas y cuándo reaccionan: energía de activación, temperatura, orientación y catalizador, con la distribución de Maxwell–Boltzmann.',
    subject: 'fq',
    levels: '4.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['cinetic', 'velocidad de reaccion', 'colision', 'reaccion'],
  },
  {
    slug: 'efecto-fotoelectrico',
    title: 'El efecto fotoeléctrico',
    description: 'Ilumina un metal con luz de distinta frecuencia e intensidad y descubre por qué hace falta una frecuencia umbral. Mide la energía cinética y el potencial de frenado.',
    subject: 'fq',
    levels: '2.º Bachillerato',
    subjectIds: ['fq-2bach'],
    keywords: ['fotoelectric', 'cuantic', 'fisica moderna', 'fisica cuantica', 'luz'],
  },
  {
    slug: 'ondas-interferencia',
    title: 'Ondas e interferencia',
    description: 'Suma dos ondas y observa interferencias constructivas y destructivas. Explora una cubeta de ondas con dos focos y una sonda que mide la diferencia de caminos.',
    subject: 'fq',
    levels: '4.º ESO a 2.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach', 'fq-2bach'],
    keywords: ['onda', 'ondulatori', 'interferen', 'sonido', 'optica'],
  },

    {
    slug: 'campo-electrico',
    title: 'Campo eléctrico y potencial',
    description: 'Arrastra cargas puntuales y mira las líneas de campo, el potencial y la fuerza sobre una carga de prueba. Lanza partículas entre placas paralelas.',
    subject: 'fq',
    levels: '2.º Bachillerato',
    subjectIds: ['fq-2bach'],
    keywords: ['campo electric', 'electrostat', 'potencial', 'coulomb', 'carga'],
  },
  {
    slug: 'campo-magnetico',
    title: 'Campo magnético y fuerza de Lorentz',
    description: 'Mueve una partícula cargada en campos eléctrico y magnético (círculo, selector de velocidades, cicloide) y mira las fuerzas entre hilos con corriente.',
    subject: 'fq',
    levels: '2.º Bachillerato',
    subjectIds: ['fq-2bach'],
    keywords: ['campo magnetic', 'magnetism', 'lorentz', 'electromagnet', 'corriente'],
  },

    {
    slug: 'leyes-newton',
    title: 'Leyes de Newton y fuerzas',
    description: 'Empuja un bloque con rozamiento sobre un plano, comprueba la acción y reacción con dos patinadores y calcula tensiones en poleas y máquina de Atwood.',
    subject: 'fq',
    levels: '4.º ESO a 1.º Bachillerato',
    subjectIds: ['fq-4eso', 'fq-1bach'],
    keywords: ['newton', 'dinamica', 'fuerza', 'rozamiento', 'tension', 'plano inclinado'],
  },
];

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getSimulatorsForTopic(subjectId: string, slug: string, title: string) {
  const text = normalize(`${slug} ${title}`);
  return SIMULATORS.filter(
    (s) => s.subjectIds.includes(subjectId) && s.keywords.some((k) => text.includes(k))
  );
}