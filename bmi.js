// מחשבון BMI. Nothing is saved or sent anywhere.
// Adults (18+): WHO categories. Under 18: BMI is read by age-and-sex percentiles, so no adult category is shown.
const CATS = [
  { max: 18.5, name: 'תת־משקל', col: '#5cc8ff' },
  { max: 25, name: 'טווח תקין', col: '#3ccf7a' },
  { max: 30, name: 'עודף משקל', col: '#ffb321' },
  { max: Infinity, name: 'השמנה', col: '#ff5146' },
];
const SCALE_MIN = 14, SCALE_MAX = 40;

export function setupBmi() {
  const modal = document.getElementById('bmiModal');
  const h = document.getElementById('bmiH'), w = document.getElementById('bmiW'), age = document.getElementById('bmiAge');
  const out = document.getElementById('bmiOut');
  document.getElementById('bmiBtn').onclick = () => { modal.classList.add('open'); h.focus(); };
  document.getElementById('bmiClose').onclick = () => modal.classList.remove('open');
  modal.onclick = e => { if (e.target === modal) modal.classList.remove('open'); };

  function calc() {
    const cm = parseFloat(h.value), kg = parseFloat(w.value), a = parseFloat(age.value);
    if (!(cm >= 100 && cm <= 230) || !(kg >= 20 && kg <= 250) || !(a >= 2 && a <= 120)) {
      out.innerHTML = '<p class="bmiHint">ממלאים גובה, משקל וגיל, והתוצאה מופיעה כאן.</p>'; return;
    }
    const m = cm / 100, bmi = kg / (m * m), v = bmi.toFixed(1);
    const why = `<p class="bmiNote">החישוב: משקל ÷ (גובה במטרים)²: <span dir="ltr">${kg} ÷ (${m.toFixed(2)})² = ${v}</span></p>
      <p class="bmiNote">BMI לא מבדיל בין שריר לשומן: ספורטאי עם הרבה מסת שריר יכול לקבל BMI גבוה ועדיין להיות בריא.</p>`;
    if (a < 18) {
      out.innerHTML = `<div class="bmiVal">${v}</div>
        <p class="bmiText">עד גיל 18 הגוף עדיין גדל, ולכן לא משתמשים בטווחים של מבוגרים. את ה־BMI משווים לבני ובנות אותו גיל ואותו מין (אחוזונים). כדי לדעת מה המספר אומר, אפשר לשאול את אחות בית הספר או רופא/ה.</p>${why}`;
      return;
    }
    const cat = CATS.find(c => bmi < c.max);
    const pct = x => ((Math.min(Math.max(x, SCALE_MIN), SCALE_MAX) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN) * 100);
    let prev = SCALE_MIN;
    const segs = CATS.map(c => { const s = `<i style="right:${pct(prev)}%;width:${pct(Math.min(c.max, SCALE_MAX)) - pct(prev)}%;background:${c.col}"></i>`; prev = c.max; return s; }).join('');
    out.innerHTML = `<div class="bmiVal" style="color:${cat.col}">${v}</div>
      <div class="bmiCat">${cat.name}</div>
      <div class="bmiBar">${segs}<b style="right:calc(${pct(bmi)}% - 2px)"></b></div>
      <div class="bmiTicks"><span>18.5</span><span>25</span><span>30</span></div>
      <p class="bmiNote">הטווחים של ארגון הבריאות העולמי (WHO) למבוגרים מגיל 18.</p>${why}`;
    // tick positions
    out.querySelectorAll('.bmiTicks span').forEach((s, i) => { s.style.right = pct([18.5, 25, 30][i]) + '%'; });
  }
  [h, w, age].forEach(el => el.addEventListener('input', calc));
  calc();
}
