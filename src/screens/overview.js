import { t, plural, list } from '../i18n/index.js';
import { esc, icon, button, num, stat, empty, weekdayShort, weekdayLong, mascot } from '../ui/html.js';
import { barChart, goalRing } from '../ui/charts.js';
import { state } from '../app/state.js';
import { renderRoute } from '../app/app.js';
import { sessionVolume, weeklyBuckets, activeWeekStreak, mondayOf, addDays, todayLocal } from '../domain/stats.js';
import { sessionRows } from './activity.js';
import { focusLabel } from './workouts.js';
import { countUp } from '../ui/motion.js';
import { illustration } from '../ui/illustrations.js';
import { needsBackupReminder } from '../domain/backup-reminder.js';
import { todayTargets, recoveryNow, recoveryList } from './nutrition.js';
import { isNative } from '../app/platform.js';

const dayIndex = day => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);

export function render() {
  const { sessions, plans, profile, meta } = state;
  const today = todayLocal(), week = mondayOf(today), month = today.slice(0, 7);
  const goal = Math.min(7, Math.max(1, profile.weeklyGoal || 4));
  const thisWeek = sessions.filter(s => s.date >= week).length;
  const monthSessions = sessions.filter(s => s.date.startsWith(month));
  const volume = monthSessions.reduce((sum, s) => sum + sessionVolume(s), 0);
  const minutes = monthSessions.reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0);
  const streak = activeWeekStreak(sessions, today);
  const lines = list('motivation');
  const line = lines[dayIndex(today) % lines.length] || '';
  const next = plans.length ? plans[sessions.length % plans.length] : null;
  const buckets = weeklyBuckets(sessions, today);
  const metric = state.ui.chart;
  const total = buckets.reduce((sum, b) => sum + b[metric], 0);
  const first = esc((meta.displayName || '').split(' ')[0]);

  const sample = !sessions.length && !profile.demoLoaded ? `<div class="banner banner-info"><div><p><strong>${t('overview.sampleTitle')}</strong></p><p>${t('overview.sampleText')}</p></div>${button(t('overview.sampleButton'), 'demo', { icon: 'bolt', size: 'sm' })}</div>` : '';
  const reminder = !isNative() && needsBackupReminder({ lastBackupAt: meta.lastBackupAt, sessions })
    ? `<div class="banner"><p>${t('settings.backupReminder')}</p>${button(t('settings.export'), 'export', { icon: 'download', size: 'sm' })}</div>` : '';
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(week, i), did = sessions.some(s => s.date === d);
    return `<li class="day${did ? ' done' : ''}${d === today ? ' now' : ''}"><abbr title="${esc(weekdayLong(d))}">${esc(weekdayShort(d))}</abbr><span>${did ? icon('check') : Number(d.slice(8))}</span></li>`;
  }).join('');

  const nextPanel = next ? `<div class="next">${illustration('plate')}
      <span class="badge">${esc(focusLabel(next.focus))}</span>
      <h3>${esc(next.name)}</h3>
      <p class="meta">${plural('workouts.exercises', next.exercises.length)}, ${plural('workouts.sets', next.exercises.reduce((n, e) => n + e.sets, 0))}</p>
      ${button(t('overview.startWorkout'), 'start-plan', { icon: 'arrow', variant: 'primary', attrs: `data-id="${esc(next.id)}"` })}
    </div>` : empty({ title: t('overview.nextEmptyTitle'), text: t('overview.nextEmptyText'), action: 'new-plan', label: t('overview.buildFirst') });

  return `<header class="page-head">
      <div><h1>${t('overview.greeting', { name: first })}</h1><p class="lead">${esc(line)}</p></div>
      ${next ? '' : button(t('overview.buildFirst'), 'new-plan', { icon: 'arrow', variant: 'primary' })}
    </header>
    ${sample}
    <div class="grid-2">
      <section class="panel goal" aria-labelledby="goal-h">
        <div class="panel-head"><h2 id="goal-h">${t('overview.goalTitle')}</h2><a class="link" href="#settings">${t('overview.goalEdit')}</a></div>
        <div class="goal-body">
          <div class="ring-wrap" role="img" aria-label="${t('overview.goalAria', { count: thisWeek, goal })}">${goalRing(thisWeek, goal)}
            <p class="ring-label"><span class="num" data-count="${thisWeek}" data-digits="0">${thisWeek}</span><small>${t('overview.goalOf', { goal })}</small></p></div>
          <p class="goal-copy">${thisWeek >= goal ? t('overview.goalMet') : t('overview.goalLeft', { count: goal - thisWeek })}</p>
        </div>
        <ol class="days">${days}</ol>
      </section>
      <section class="panel" aria-labelledby="next-h">
        <div class="panel-head"><h2 id="next-h">${t('overview.nextTitle')}</h2></div>
        ${nextPanel}
      </section>
    </div>
    ${reminder}
    <div class="stats">
      ${stat({ label: t('overview.statWorkouts'), value: monthSessions.length, foot: t('overview.statWorkoutsFoot', { count: sessions.length }), ic: 'dumbbell' })}
      ${stat({ label: t('overview.statVolume'), value: volume, unit: t('common.kg'), foot: t('overview.statVolumeFoot'), ic: 'chart' })}
      ${stat({ label: t('overview.statTime'), value: minutes / 60, digits: 1, unit: t('common.hours'), foot: t('overview.statTimeFoot'), ic: 'clock' })}
      ${stat({ label: t('overview.statStreak'), value: streak, unit: t('overview.statStreakUnit'), foot: streak ? t('overview.statStreakFoot') : t('overview.statStreakFootNone'), ic: 'flame' })}
    </div>
    ${fuelPanel()}
    <div class="grid-2 wide-left">
      <section class="panel" aria-labelledby="chart-h">
        <div class="panel-head"><div><h2 id="chart-h">${t('overview.chartTitle')}</h2><p class="panel-sub">${t('overview.chartLead')}</p></div>
          <div class="segmented" role="group" aria-label="${t('overview.chartTitle')}">
            <button type="button" data-action="chart" data-metric="sessions" aria-pressed="${metric === 'sessions'}">${t('overview.chartSessions')}</button>
            <button type="button" data-action="chart" data-metric="volume" aria-pressed="${metric === 'volume'}">${t('overview.chartVolume')}</button></div></div>
        <p class="chart-total"><strong>${num(total)}</strong> ${metric === 'sessions' ? t('overview.chartTotalSessions') : t('overview.chartTotalVolume')}</p>
        ${barChart(buckets, { metric, label: b => `${b.start}: ${num(b[metric])}`, aria: t(metric === 'sessions' ? 'overview.chartAriaSessions' : 'overview.chartAriaVolume', { list: buckets.map(b => `${b.start} ${num(b[metric])}`).join(', ') }) })}
      </section>
      <section class="panel" aria-labelledby="recent-h">
        <div class="panel-head"><h2 id="recent-h">${t('overview.recentTitle')}</h2><a class="link" href="#activity">${t('overview.viewAll')}</a></div>
        ${sessions.length ? sessionRows(sessions.slice(0, 4)) : `<div class="empty">${mascot('sm')}<h3>${t('activity.emptyTitle')}</h3><p>${t('activity.emptyText')}</p></div>`}
      </section>
    </div>`;
}

function fuelPanel() {
  const r = todayTargets();
  const kcal = r.kcal ? `<p class="big-num num">${num(r.kcal.low)}–${num(r.kcal.high)}<small>${t('nutrition.kcalUnit')}</small></p><p class="meta">${t(`nutrition.goal.${r.goalApplied}`)}, ${t('common.estimate').toLowerCase()}</p>` : `<p class="muted">${t('nutrition.needShort')}</p>`;
  return `<div class="grid-2"><section class="panel" aria-labelledby="fuel-h"><div class="panel-head"><h2 id="fuel-h">${t('nutrition.todayTitle')}</h2><a class="link" href="#nutrition">${t('overview.viewAll')}</a></div>${kcal}</section>
    <section class="panel" aria-labelledby="rec-o-h"><div class="panel-head"><h2 id="rec-o-h">${t('nutrition.recoveryTitle')}</h2><a class="link" href="#nutrition">${t('overview.viewAll')}</a></div>${recoveryList(recoveryNow(), { limit: 3 })}</section></div>`;
}

export function mount() {
  document.querySelectorAll('#content [data-count]').forEach(countUp);
}

export const actions = {
  chart: el => { state.ui.chart = el.dataset.metric; renderRoute({ focus: false }); },
};
