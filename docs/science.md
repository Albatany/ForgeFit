# The science behind ForgeFit's numbers

Every calorie, nutrition, recovery and training number in ForgeFit is an estimate shown as a range. This page lists each rule, where it comes from, how strong the evidence is, and where it breaks down. The code is in `src/domain/` and every rule has unit tests in `tests/domain/`.

**How sources were checked.** Each source below was located and its key figure confirmed on 2026-11-29 through the publisher, PubMed, PubMed Central or an official PDF. Where only an abstract, a press release or a secondary copy could be read, the entry says so. Evidence levels use a GRADE-style scale (high, moderate, low, very low): randomised trials and meta-analyses start high, observational data and equations derived from them start lower, and position stands and consensus guidance are rated by the evidence they summarise.

ForgeFit gives general guidance. It is not medical advice and does not replace a doctor, dietitian, physiotherapist or coach.

## 1. Resting energy (BMR)

| Rule | `bmr()` in `src/domain/calories.js` |
| --- | --- |
| Default formula | Mifflin-St Jeor: 10 x weight (kg) + 6.25 x height (cm) - 5 x age (years) + 5 for men or - 161 for women |
| When body fat is known | Katch-McArdle: 370 + 21.6 x lean body mass (kg) |
| When sex is not given | The average of the two constants (-78), and the app says so |
| Range shown | +/- 10% |

**Why Mifflin-St Jeor.** It was derived from indirect calorimetry in 498 healthy adults aged 19 to 78 (Mifflin et al., 1990). A systematic review comparing the common equations found it predicted resting metabolic rate within 10% of measured values in more non-obese and obese adults than any other equation, with the narrowest error range (Frankenfield et al., 2005). Evidence: **moderate**.

**Why +/- 10%.** That review's own threshold: most, not all, people land within 10%. Some fall outside it, which is why ForgeFit shows a range.

**Katch-McArdle.** A lean-mass equation from exercise physiology textbooks, often preferred for lean, muscular people. Its accuracy depends on an accurate body-fat measurement, which most people do not have, so ForgeFit uses it only when you enter a body-fat value. Evidence: **low**.

**Limits.** The equations were built on limited populations. The 2005 review warns that accuracy is uncertain for groups that were under-represented, for example some Asian populations, older adults and athletes.

## 2. Daily energy (TDEE)

| Rule | `dailyTargets()` |
| --- | --- |
| Activity outside training | BMR x a factor range: mostly sitting 1.2–1.3, lightly active 1.35–1.45, moderately active 1.5–1.6, very active 1.65–1.8, physical job or athlete 1.85–2.0 |
| Training | Added separately from the sessions you log that day, as net calories (see 3) |

**Evidence: low.** These are the conventional activity factors used with resting-energy equations; they are approximations. As a cross-check, the FAO/WHO/UNU report on human energy requirements (2004) describes total daily activity in physical activity level (PAL) bands: sedentary or light 1.40–1.69, active 1.70–1.99, vigorous 2.00–2.39. ForgeFit's factors sit lower because logged training is added on top instead of being folded into the factor.

## 3. Calories burned in a session

| Rule | `sessionKcal()` and `cardioMet()` |
| --- | --- |
| Formula | kcal = MET x body weight (kg) x hours |
| Strength | 3.5 to 5.0 MET (Compendium codes 02054 and 02052) |
| Cardio | The Compendium entry for the activity and speed or effort, with the neighbouring entries as the range |
| Added to a day | Net calories, (MET - 1) x weight x hours, so resting energy is not counted twice |

**Source.** The 2024 Adult Compendium of Physical Activities (Herrmann et al., 2024), read from the official activity table PDF. Codes used:

- Resistance training: 02054 (multiple exercises, 8–15 reps, 3.5 MET), 02052 (squats, deadlifts, 5.0), 02050 (power lifting or bodybuilding, vigorous, 6.0; listed for reference).
- Running by speed: codes 12028 to 12135, from 6.5 MET at 4–4.2 mph up to 23.0 MET at 14 mph; 12150 (running, general, 8.0) when no distance is logged.
- Walking by speed: 17152 to 17231 (2.8 to 8.5 MET).
- Cycling outdoors by speed: 01010 to 01060 (4.0 to 16.8 MET); stationary cycling by effort: 01210 to 01232 (3.5 to 10.3 MET).
- Rowing ergometer: 02071 (moderate, under 100 W, 5.0), 02070 (vigorous, 7.3), 02073 (150–199 W, 11.0).
- Elliptical 02048 (5.0) and 02049 (9.0); stair ergometer 02065 (9.3); rope skipping 02068 (11.0); swimming laps 18240 (slow, 5.8) and 18230 (fast, 9.8).

**Evidence: moderate** for the average energy cost of an activity, **low** for any one person. A MET assumes a standard resting rate; people with a higher or lower resting rate, different skill or different body composition burn more or less. Strength-training METs are especially rough because rest periods vary.

## 4. Calorie targets by goal

| Goal | Target |
| --- | --- |
| Maintain, general fitness, strength, endurance | Maintenance range (2 + 3) |
| Lose weight | Maintenance minus a deficit for 0.5–1.0% of body weight per week, capped at 0.9 kg (about 2 lb) per week |
| Gain weight | Maintenance plus a surplus for 0.25–0.5% of body weight per week |
| Energy per kg of weight change | 7,700 kcal (the 3,500 kcal per pound rule) |

**Sources.**

- Loss rate: the CDC advises gradual, steady loss of about 1 to 2 pounds (0.45–0.9 kg) a week, linked to keeping weight off (CDC, Steps for Losing Weight). The 0.5–1.0% of body weight per week range for people who train comes from Helms, Aragon and Fitschen (2014), a narrative review for natural bodybuilders; the exact percentage could not be confirmed from the abstract alone, so it is treated as **low** evidence and always capped by the CDC figure.
- Gain rate: Iraki et al. (2019), a narrative review, suggests about 0.25–0.5% of body weight per week for novice and intermediate lifters. Evidence: **low**.
- 7,700 kcal per kg: the long-standing rule. Hall (2008) showed it roughly holds for people with more than about 30 kg of body fat and overestimates the deficit needed for leaner people, and later work (Hall and Chow, 2013) shows real weight change slows over time as the body adapts. ForgeFit therefore presents targets as starting points and asks you to watch your actual trend.

## 5. Safety rules (applied before any goal)

| Rule | What happens |
| --- | --- |
| Under 18 | No deficit or surplus; maintenance only, with a note to talk to a doctor or dietitian |
| BMI under 18.5 and goal is weight loss | No deficit; maintenance only, with a note |
| Calorie floor | Never below 1,200 kcal (women), 1,500 kcal (men) or 1,350 kcal (sex not given) |
| Weekly loss cap | 0.9 kg per week whatever your body weight |
| Pregnancy, breastfeeding, medical conditions | Always-visible note to get personal advice; the app does not track these |

**Basis.** The NIH/NHLBI 1998 obesity guidelines describe low-calorie diets of about 1,000–1,200 kcal a day for women and 1,200–1,600 kcal for men under clinical care (confirmed from secondary clinical summaries; the men's range appears as 1,200–1,500 in one of them). Because ForgeFit is used without supervision, it takes the top of the women's range and a middle value for men as hard floors. Evidence: **low** (expert consensus). The cap comes from the CDC guidance in section 4.

## 6. Protein, fat, carbohydrate and fluids

| Nutrient | Rule |
| --- | --- |
| Protein | g per kg of a reference weight: 1.6–2.2 (lose, gain, strength), 1.4–2.0 (maintain, general), 1.2–1.6 (endurance). The reference weight is your weight, capped at the weight for a BMI of 27.5 so higher body fat does not inflate the number |
| Fat | 20–35% of calories |
| Carbohydrate | What is left after protein and fat |
| Fluids | About 2.0 L (women), 2.5 L (men) or 2.25 L (not given) of total water a day from drinks and food, plus 0.5–1.0 L per hour of training |

**Sources.**

- Protein: the ISSN position stand (Jäger et al., 2017) recommends 1.4–2.0 g/kg/day for building and maintaining muscle, with more during calorie restriction in trained people. A meta-analysis of 49 trials (Morton et al., 2018) found gains in fat-free mass levelled off around 1.6 g/kg/day, with an upper confidence limit near 2.2. Evidence: **moderate**. The BMI-27.5 cap is ForgeFit's own choice to avoid unrealistic numbers at high body weights (**very low**, a practical rule).
- Fat: the Institute of Medicine's Acceptable Macronutrient Distribution Range for adults, 20–35% of energy (IOM, 2002/2005). Evidence: **moderate** (guideline). A 2024 National Academies letter report reconsiders these ranges; its conclusions were not reviewed here.
- Carbohydrate: the remainder. As a cross-check, the joint position of the Academy of Nutrition and Dietetics, Dietitians of Canada and ACSM (Thomas et al., 2016) gives g/kg ranges that rise with training load (about 3–5 for light training up to 8–12 for very heavy training; tiers confirmed from a secondary table).
- Fluids: EFSA's adequate intakes for adults, 2.0 L/day for women and 2.5 L/day for men, from all drinks and food, under moderate conditions (EFSA, 2010). Evidence: **moderate** (population reference). Exercise top-up: ACSM's position stand on exercise and fluid replacement (Sawka et al., 2007) aims to avoid losing more than 2% of body weight to sweat and notes sweat rates vary widely between people (roughly 0.5–2 L per hour in a secondary copy of the text). ForgeFit's 0.5–1.0 L per hour is a simple starting point; weighing yourself before and after training is the better guide. Evidence: **low** for any one person.

## 7. Recovery

| Rule | `recovery()` in `src/domain/recovery.js` |
| --- | --- |
| Per muscle | Hard sets in the latest session that hit it (a main muscle counts 1 per set, a helper muscle 0.5): 6 or more → 48–72 h, 3 to 5.5 → 36–48 h, under 3 → 24–36 h |
| Whole body | Training on 6 or more of the last 7 days → suggest a full rest day |

**Basis.** ACSM guidance for health-oriented resistance training is to train each major muscle group 2–3 days a week with at least 48 hours between sessions for the same group (widely reported from ACSM's guidelines; confirmed only from secondary sources). The set thresholds that scale the window are ForgeFit's heuristic, not a published rule. Evidence: **low** for the 48 h guidance, **very low** for the scaling. Recovery depends on sleep, nutrition, age, training history and how hard the sets were, none of which the app measures.

## 8. Typical sets, reps and rest

| Goal | Compound lifts | Isolation lifts |
| --- | --- | --- |
| Strength | 2–4 sets x 3–8 reps, 2–5 min rest | 2–3 x 6–10, 90–120 s |
| Size, general fitness, weight change | 3–4 x 6–12, 90–180 s | 2–4 x 8–15, 60–90 s |
| Endurance | 2–3 x 12–20, 60–90 s | 2–3 x 15–20, 30–60 s |
| Holds (plank) | 2–4 holds of 20–60 s, 30–60 s rest | |

**Sources.** ACSM's 2026 position stand, an overview of 137 systematic reviews (Currier et al., 2026, *Med Sci Sports Exerc* 58(4):851–872), found strength improved with heavier loads (at least 80% of one-rep max) for 2–3 sets, at least twice a week, and muscle size improved with higher weekly volume (at least 10 sets per muscle per week); training to failure, equipment type and periodisation did not consistently change results. Only the abstract and ACSM's summary could be read; the full text sits behind a bot check. The 2009 ACSM position stand (Ratamess et al.) remains the source for repetition and rest ranges by goal. On rest periods the evidence is mixed: one trial in trained men found 3 minutes beat 1 minute for strength and size (Schoenfeld et al., 2016), while an umbrella review found inter-set rest did not consistently affect hypertrophy. Evidence: **moderate** for loads and volume, **low** for exact rest times.

**Tempo in the simulations** (about 2 s lowering, 1 s lifting) is a common coaching convention for control, not an evidence-based optimum.

## 9. Achievement thresholds

Achievements are rules stored as data (`src/domain/achievements/rules.js`), evaluated from the whole history after every relevant event, and unlocked once per tier. Thresholds were checked so none rewards risky behaviour:

| Rule | Safeguard | Basis |
| --- | --- | --- |
| Weight goal (quarter, half, three quarters, done) | Only weight change up to 1% of body weight lost or 0.5% gained per week is credited; faster change earns nothing extra | Loss and gain rates from section 4 (CDC; Helms et al., 2014; Iraki et al., 2019) |
| Rhythm (weekly goal streak) | The weekly goal counts at most 6 sessions, and a week with training on all 7 days does not count | At least one rest day a week; ACSM recovery guidance in section 7 |
| Active week (cardio) | 150 minutes of moderate cardio a week, vigorous minutes (6 MET or more) counted double | WHO 2020 guidelines: 150–300 min moderate or 75–150 min vigorous per week (strong recommendation, moderate-certainty evidence) |
| Back at it (comeback) | A gap of 21 days or more | Motivational choice, not a physiological threshold |
| Session counts, volume, distance, personal records, muscle variety | Rewards consistency and variety, never a single extreme session | Motivational milestones; the numbers are round targets, not evidence-based thresholds |

No achievement or leaderboard rewards the fastest weight loss, the lowest body weight, or training every day.

## 10. Leaderboard limits

Leaderboards are opt-in and built from session totals the user sends: training day, kg × reps, number of sets, duration and cardio minutes. No exercise names, notes, sets or body data leave the device, and sample data never does. Every value is self-reported and labelled that way. Periods are UTC calendar weeks (Monday start) and months. The checks run on the server (`supabase/migrations/*_leaderboard.sql`).

**Which boards exist, and which do not.** Weekly volume, monthly consistency and weekly cardio. There is no board for the heaviest single lift, the most weight lost, the lowest body weight, the longest streak or the most days trained: each of those rewards behaviour that the safety rules in sections 5 and 7 try to prevent.

| Rule | Value | Basis | Evidence |
| --- | --- | --- | --- |
| Consistency credit | At most 5 training days per week count | Resistance training on at least 2 days a week, and 48–72 h before the same muscles are trained hard again (sections 7 and 8; WHO 2020; ACSM 2026). Capping at 5 means two rest days a week never cost rank | Guideline-based for the minimum; the cap of 5 is a design choice |
| Cardio credit | Up to 300 minutes per week | WHO 2020: 150–300 min of moderate activity per week. Minutes above the top of that range add nothing to rank | Guideline (strong recommendation, moderate-certainty evidence) |
| Cardio in one session | Held for review above 240 min | Long events exist (marathons, long rides), so this is held, not refused | Engineering threshold |
| Volume in one session | Refused above 100,000 kg; held above 40,000 kg | Worked example: 30 working sets × 10 reps × 100 kg = 30,000 kg, already a very long, hard session. 40,000 kg is above what almost anyone logs; 100,000 kg is treated as a typing error | Engineering threshold, not from a study |
| Volume per minute | Held above 1,000 kg per minute of session | A set of 10 reps takes roughly 30–40 s and rest between sets is usually 1–3 min (section 8), so about one set every 1.5–2 min. 1,000 kg/min needs sets near 1,500–2,000 kg (for example 10 × 150 kg leg press) with almost no rest | Derived from section 8 rest guidance; the threshold itself is a judgment call |
| Sets per minute | Held above 2 sets per minute | Same reasoning: a set plus its rest rarely takes under 30 s | Engineering threshold |
| Strength sessions per day | A third strength session on the same day is held | Two sessions a day is a known split; more is unusual and also the easiest way to farm volume | Engineering threshold |
| Old sessions | Refused if more than 35 days old | Stops backfilling months of entries into a weekly or monthly board | Design choice |
| Rate | At most 30 submissions per user per day | Abuse limit | Design choice |

Held entries count for nothing until an admin approves them; refused entries are never stored. A user can leave the boards (instant), remove all their entries, or delete the whole cloud account.

**Limits of this approach.** Self-reported totals cannot be verified. The checks only catch values that are unlikely for a person, not a determined cheat who logs believable numbers. The thresholds marked as engineering choices have not been tested against real ForgeFit data; once there is data, the share of held entries should be checked and the thresholds adjusted if they hold back many honest sessions.

## References

- Currier BS, D'Souza AC, Singh MAF, et al. American College of Sports Medicine position stand. Resistance training prescription for muscle function, hypertrophy, and physical performance in healthy adults: an overview of reviews. *Med Sci Sports Exerc*. 2026;58(4):851–872.
- Centers for Disease Control and Prevention. Steps for losing weight. https://www.cdc.gov/healthy-weight-growth/losing-weight
- EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific opinion on dietary reference values for water. *EFSA Journal*. 2010;8(3):1459.
- FAO/WHO/UNU. Human energy requirements. Report of a joint expert consultation. FAO Food and Nutrition Technical Report Series 1. Rome; 2004.
- Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. *J Am Diet Assoc*. 2005;105(5):775–789.
- Hall KD. What is the required energy deficit per unit weight loss? *Int J Obes*. 2008;32(3):573–576.
- Hall KD, Chow CC. Why is the 3500 kcal per pound weight loss rule wrong? *Int J Obes*. 2013;37(12):1614.
- Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. *J Int Soc Sports Nutr*. 2014;11:20.
- World Health Organization. WHO guidelines on physical activity and sedentary behaviour. Geneva: WHO; 2020.
- Herrmann SD, Willis EA, Ainsworth BE, et al. 2024 Adult Compendium of Physical Activities: a third update of the energy costs of human activities. *J Sport Health Sci*. 2024;13(1):6–12. Activity tables: https://pacompendium.com
- Institute of Medicine. Dietary Reference Intakes for energy, carbohydrate, fiber, fat, fatty acids, cholesterol, protein, and amino acids. Washington, DC: National Academies Press; 2002/2005.
- Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. *Sports*. 2019;7(7):154.
- Jäger R, Kerksick CM, Campbell BI, et al. International Society of Sports Nutrition position stand: protein and exercise. *J Int Soc Sports Nutr*. 2017;14:20.
- Mifflin MD, St Jeor ST, Hill LA, et al. A new predictive equation for resting energy expenditure in healthy individuals. *Am J Clin Nutr*. 1990;51(2):241–247.
- Morton RW, Murphy KT, McKellar SR, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. *Br J Sports Med*. 2018;52(6):376–384.
- National Heart, Lung, and Blood Institute. Clinical guidelines on the identification, evaluation, and treatment of overweight and obesity in adults. 1998.
- Ratamess NA, Alvar BA, Evetoch TK, et al. American College of Sports Medicine position stand. Progression models in resistance training for healthy adults. *Med Sci Sports Exerc*. 2009;41(3):687–708.
- Sawka MN, Burke LM, Eichner ER, et al. American College of Sports Medicine position stand. Exercise and fluid replacement. *Med Sci Sports Exerc*. 2007;39(2):377–390.
- Schoenfeld BJ, Pope ZK, Benik FM, et al. Longer interset rest periods enhance muscle strength and hypertrophy in resistance-trained men. *J Strength Cond Res*. 2016;30(7):1805–1812.
- Thomas DT, Erdman KA, Burke LM. Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the American College of Sports Medicine: nutrition and athletic performance. *J Acad Nutr Diet*. 2016;116(3):501–528.
