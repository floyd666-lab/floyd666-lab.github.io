// Сова «Приоритета» в виде чистого вектора: дуги и кривые, снятые с пропорций логотипа.
// Координаты нормированы по высоте логотипа (от -0.5 до 0.5), ось Y вверх. s — высота совы в единицах сцены.
// Три детали: голова с кольцами глаз, тело с дугой снизу и маленькая лапка под дугой.

const DEG = Math.PI / 180;

export function createOwlShapes(THREE, s = 1) {
  const P = (x, y) => [x * s, y * s];

  // ---------- Голова: два кольца, уши, клюв, ложбинка между кольцами сверху ----------
  const L = [-0.113, 0.371], R = [0.115, 0.371];
  const RO = 0.132; // внешний радиус колец
  const RI = 0.079; // радиус глаз (отверстий)
  const head = new THREE.Shape();
  head.moveTo(...P(-0.274, 0.5)); // кончик левого уха
  head.lineTo(...P(-0.224, 0.447));
  head.absarc(L[0] * s, L[1] * s, RO * s, 147 * DEG, 299 * DEG, false); // левое кольцо снизу
  head.lineTo(...P(0.001, 0.207)); // кончик клюва
  head.absarc(R[0] * s, R[1] * s, RO * s, 241 * DEG, 393 * DEG, false); // правое кольцо снизу
  head.lineTo(...P(0.274, 0.5)); // кончик правого уха
  head.absarc(R[0] * s, R[1] * s, RO * s, 100 * DEG, 151 * DEG, false); // верх правого кольца к ложбинке
  head.absarc(L[0] * s, L[1] * s, RO * s, 29 * DEG, 80 * DEG, false); // от ложбинки по верху левого кольца
  head.lineTo(...P(-0.274, 0.5));
  [L, R].forEach(([cx, cy]) => {
    const eye = new THREE.Path();
    eye.absarc(cx * s, cy * s, RI * s, 0, Math.PI * 2, true);
    head.holes.push(eye);
  });

  // ---------- Тело: острый уголок слева сверху, прямые бока, большая дуга снизу ----------
  const body = new THREE.Shape();
  body.moveTo(...P(-0.2405, 0.224));
  body.lineTo(...P(-0.2405, -0.03));
  body.absellipse(0.2415 * s, -0.03 * s, 0.482 * s, 0.4675 * s, Math.PI, Math.PI * 1.5, false);
  body.lineTo(...P(0.2425, 0.073));
  body.absarc(0.1625 * s, 0.073 * s, 0.08 * s, 0, Math.PI / 2, false);
  body.lineTo(...P(-0.142, 0.153));
  body.absarc(-0.142 * s, 0.253 * s, 0.1 * s, 270 * DEG, 197 * DEG, true);

  // ---------- Лапка: прямоугольник с вогнутым боком вдоль дуги тела ----------
  const foot = new THREE.Shape();
  foot.moveTo(...P(-0.2405, -0.3635));
  foot.lineTo(...P(-0.2405, -0.447));
  foot.lineTo(...P(-0.08, -0.449));
  foot.quadraticCurveTo(...P(-0.113, -0.408), ...P(-0.132, -0.3635));
  foot.lineTo(...P(-0.2405, -0.3635));

  return [head, body, foot];
}

// Пропорции логотипа: ширина к высоте
export const OWL_ASPECT = 0.549;
