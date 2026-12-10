// Análisis diario y de patrones, 100% local: combina las comidas
// registradas (con su estimación nutricional, ver js/nutrition.js), la
// hidratación, el estado digestivo y el diario para dar una lectura
// conjunta del día ("Tu equilibrio de hoy") y detectar coincidencias entre
// alimentos y malestar a lo largo del tiempo. No diagnostica ni sustituye
// a tu equipo médico: toda correlación se presenta como tal, nunca como
// causa demostrada (punto 5 de la revisión de dic. 2026).
const DailyAnalysis = (() => {
  function diasHastaCaducidad(fechaISO) {
    if (!fechaISO) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fecha = new Date(fechaISO + "T00:00:00");
    if (isNaN(fecha.getTime())) return null;
    return Math.round((fecha - hoy) / 86400000);
  }

  function foodKeyFor(dateISO) {
    const current = Store.getCurrentState(dateISO);
    if (window.ViewMiDia && typeof ViewMiDia.primaryFoodKey === "function") return ViewMiDia.primaryFoodKey(current && current.sintomas);
    return "mantenimiento";
  }

  // Resuelve la estimación nutricional de UNA comida ya registrada, sin
  // pedir nunca volver a introducirla (hallazgo real, dic. 2026: las
  // comidas registradas tocando "Registrar" sobre una comida ya
  // planificada del día -la forma más habitual de registrar en el uso
  // real- nunca pasaban por js/nutrition.js, así que se quedaban sin
  // nutritionEstimate para siempre). Si ya hay una estimación guardada, se
  // usa tal cual (nunca se recalcula de otra forma). Si no la hay, se
  // intenta reconstruir, en este orden, a partir de datos que ya existen:
  // 1) la receta vinculada (recetaId), con sus propios macros curados;
  // 2) el texto de la entrada del diario vinculada (mealId), si la hay.
  // En cuanto se logra, se guarda (Store.updateDailyMeal/updateDiaryEntry)
  // para no tener que repetir este cálculo cada vez que se mire el día.
  function resolveMealEstimate(m, dateISO) {
    if (m.nutritionEstimate && m.nutritionEstimate.items && m.nutritionEstimate.items.length) return m.nutritionEstimate;
    let est = null;
    if (m.recetaId && window.Nutrition) {
      const receta = (window.RECIPES || []).find((r) => r.id === m.recetaId);
      if (receta) est = Nutrition.estimateFromRecipe(receta);
    }
    let diaryEntry = null;
    if (!est && window.Nutrition) {
      diaryEntry = (Store.getDiaryEntries() || []).find((e) => e.mealId === m.id);
      if (diaryEntry && diaryEntry.comidas) {
        const sinNombre = diaryEntry.comidas.replace(/^[^.]*\.\s*/, "");
        est = Nutrition.estimateFromText(sinNombre || diaryEntry.comidas);
      }
    }
    if (est && est.items && est.items.length) {
      Store.updateDailyMeal(m.id, { nutritionEstimate: est }, dateISO);
      if (!diaryEntry) diaryEntry = (Store.getDiaryEntries() || []).find((e) => e.mealId === m.id);
      if (diaryEntry) Store.updateDiaryEntry(diaryEntry.id, { nutritionEstimate: est });
    }
    return est;
  }

  // Igual que Store.getDailyMeals, pero rellenando (y guardando) sobre la
  // marcha la estimación nutricional que falte en comidas ya registradas,
  // para que el resto de la app (tarjeta de hoy, informe, asistente) vea
  // siempre datos completos sin que la usuaria tenga que volver a
  // introducir nada.
  function resolveMealsForDay(dateISO) {
    const meals = Store.getDailyMeals(dateISO) || [];
    meals.forEach((m) => {
      if (m.estado === "registrada" && (!m.nutritionEstimate || !m.nutritionEstimate.items || !m.nutritionEstimate.items.length)) {
        const est = resolveMealEstimate(m, dateISO);
        if (est) m.nutritionEstimate = est;
      }
    });
    return meals;
  }

  // Suma las estimaciones nutricionales de las comidas marcadas como
  // "registrada" de un día (resolviendo primero cualquiera que todavía no
  // la tuviera, ver resolveMealEstimate). No recalcula nada de más: usa
  // siempre el mismo valor en cuanto se ha calculado una vez.
  function aggregateDay(dateISO) {
    const meals = resolveMealsForDay(dateISO);
    const registradas = meals.filter((m) => m.estado === "registrada");
    const totals = { kcal: 0, prot: 0, grasa: 0, cho: 0, fibra: 0 };
    let hasData = false;
    let parcial = false;
    registradas.forEach((m) => {
      const est = m.nutritionEstimate;
      if (est && est.items && est.items.length) {
        hasData = true;
        totals.kcal += est.totals.kcal || 0;
        totals.prot += est.totals.prot || 0;
        totals.grasa += est.totals.grasa || 0;
        totals.cho += est.totals.cho || 0;
        totals.fibra += est.totals.fibra || 0;
        if (est.completeness !== "completa") parcial = true;
      }
    });
    Object.keys(totals).forEach((k) => (totals[k] = Math.round(totals[k] * 10) / 10));
    totals.kcal = Math.round(totals.kcal);
    return { totals, registradas: registradas.length, pendientes: meals.length - registradas.length, hasData, parcial };
  }

  // Resumen para la tarjeta "Tu equilibrio de hoy" (punto 6): une nutrición
  // acumulada, hidratación y una propuesta concreta de qué comer a
  // continuación, no solo cifras sueltas.
  function buildTodaySummary(dateISO = Store.todayISO()) {
    const agg = aggregateDay(dateISO);
    const foodKey = foodKeyFor(dateISO);
    const profile = Store.getProfile();
    const hidratacionMl = Store.getHydration(dateISO);
    const objetivo = profile.objetivoHidratacionMl || 2000;
    const resumen = [];
    if (!agg.hasData) {
      resumen.push(agg.registradas ? "Tus comidas de hoy todavía no tienen una estimación nutricional completa." : "Todavía no has registrado ninguna comida hoy.");
    } else {
      resumen.push(`Llevas ~${agg.totals.kcal} kcal estimadas en ${agg.registradas} comida${agg.registradas === 1 ? "" : "s"} registrada${agg.registradas === 1 ? "" : "s"}${agg.parcial ? " (cálculo parcial: algún ingrediente no se reconoció)" : ""}.`);
    }
    if (hidratacionMl < objetivo * 0.5) resumen.push("Vas por debajo de la mitad de tu objetivo de hidratación de hoy.");
    return { ...agg, foodKey, hidratacionMl, objetivo, resumen, siguiente: suggestNextMeal(dateISO, foodKey) };
  }

  // Propone qué comer en la siguiente comida pendiente del día, con el
  // mismo criterio que ya usa "¿Qué como hoy?" (js/views/pantry.js) y el
  // asistente conversacional: prioriza síntoma actual y despensa que
  // caduca pronto. Devuelve null si no hay ninguna comida pendiente.
  function suggestNextMeal(dateISO, foodKey) {
    const meals = Store.getDailyMeals(dateISO) || [];
    const pending = meals.find((m) => m.estado !== "registrada");
    if (!pending) return null;
    const slotCat = pending.slot === "cena_ligera" || pending.slot === "cena" ? "cena_ligera" : pending.slot;
    let pool = (window.RECIPES || []).filter((r) => Array.isArray(r.cat) && r.cat.includes(slotCat));
    const matched = pool.filter((r) => r.estados.includes(foodKey));
    if (matched.length) pool = matched;
    const urgentNames = Store.getPantry()
      .filter((p) => { const d = diasHastaCaducidad(p.caducidad); return d !== null && d <= 3; })
      .map((p) => Nutrition.normalize(p.nombre));
    if (urgentNames.length && pool.length) {
      const scored = pool.map((r) => ({ r, usa: urgentNames.some((n) => Nutrition.normalize(r.ing.join(" | ")).includes(n)) }));
      scored.sort((a, b) => Number(b.usa) - Number(a.usa));
      pool = scored.map((x) => x.r);
    }
    const top = pool.length ? pool[0] : null;
    const usaDespensaUrgente = !!(top && urgentNames.some((n) => Nutrition.normalize(top.ing.join(" | ")).includes(n)));
    return { meal: pending, receta: top, usaDespensaUrgente };
  }

  // Serie de totales diarios para los informes semanal/mensual (gráficos
  // con js/charts.js). "days" incluye el día de hoy.
  function dailySeries(days, endISO = Store.todayISO()) {
    const end = new Date(endISO + "T00:00:00");
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      const iso = Store.todayISO(d);
      out.push({ dateISO: iso, ...aggregateDay(iso) });
    }
    return out;
  }

  // Aprendizaje de patrones alimento↔malestar (punto 5): combina dos
  // fuentes reales ya existentes en la app —el diario digestivo manual
  // (comidas + dolor/hinchazón/síntomas) y las valoraciones puntuales de
  // comidas concretas ("¿Cómo te ha sentado?")— y usa la base nutricional
  // completa (en vez de una lista fija de ~18 palabras) para reconocer
  // alimentos en el texto. Nunca presenta esto como una intolerancia
  // confirmada: solo como coincidencia a vigilar (correlación, no causa).
  function learnedPatterns({ minOccurrences = 2, minRatio = 0.6 } = {}) {
    const pairs = [];
    (Store.getDiaryEntries() || []).forEach((e) => {
      if (!e.comidas) return;
      const malestar = (Number(e.dolor) || 0) >= 6 || (Number(e.hinchazon) || 0) >= 6 || (e.sintomas || []).includes("diarrea") || (e.sintomas || []).includes("sangre");
      pairs.push({ text: e.comidas, malestar });
    });
    const diaryByMealId = new Map((Store.getDiaryEntries() || []).filter((e) => e.mealId).map((e) => [e.mealId, e]));
    (Store.getMealFeedback() || []).forEach((f) => {
      if (!f.mealId) return;
      const entry = diaryByMealId.get(f.mealId);
      if (!entry || !entry.comidas) return;
      const malestarFeedback = (f.sintomas || []).some((s) => s !== "bien");
      pairs.push({ text: entry.comidas, malestar: malestarFeedback });
    });

    const tally = new Map(); // foodId -> { n, bad, total }
    pairs.forEach(({ text, malestar }) => {
      const ids = Array.from(new Set(Nutrition.foodIdsInText(text)));
      ids.forEach((id) => {
        const t = tally.get(id) || { total: 0, bad: 0 };
        t.total++;
        if (malestar) t.bad++;
        tally.set(id, t);
      });
    });
    const dbById = new Map((window.NUTRITION_DB || []).map((it) => [it.id, it]));
    const candidates = Array.from(tally.entries())
      .filter(([, v]) => v.total >= minOccurrences && v.bad / v.total >= minRatio)
      .map(([id, v]) => ({ id, nombre: dbById.get(id) ? dbById.get(id).n : id, bad: v.bad, total: v.total, ratio: v.bad / v.total }))
      .sort((a, b) => b.ratio - a.ratio || b.total - a.total)
      .slice(0, 8);
    return candidates;
  }

  return { aggregateDay, buildTodaySummary, suggestNextMeal, dailySeries, learnedPatterns, foodKeyFor, resolveMealEstimate, resolveMealsForDay };
})();

window.DailyAnalysis = DailyAnalysis;
