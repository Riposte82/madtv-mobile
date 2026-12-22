// Persistent retro HUD for the Senderhaus screen: CRT preview of whatever is
// on air, plus money, viewers and clock. UI-side only.
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { gameClockLabel } from '../../engine/clock';
import { formatDateShort } from '../i18n';
import { useDisplay } from '../format';
import { onAirProgramme } from './towerModel';
import { screenColourFor } from './TowerView';

export function TowerHUD() {
  const { state, t, lang } = useGame();
  const { formatMoney, formatViewers, title } = useDisplay();
  const player = playerStation(state);
  const report = state.reports.length > 0 ? state.reports[state.reports.length - 1] : null;

  let onAirTitle: string | null = null;
  let onAirColour = '#10141c';
  for (let channel = 0; channel < player.channels; channel += 1) {
    const programme = onAirProgramme(state, player, channel);
    if (programme) {
      onAirTitle = title(programme.title);
      onAirColour = screenColourFor(programme.id);
      break;
    }
  }

  return (
    <div className="tower-hud" data-testid="tower-hud">
      <div className="hud-crt">
        <div
          className="crt-screen"
          data-onair={onAirTitle ? 'yes' : 'no'}
          style={onAirTitle ? { background: onAirColour } : undefined}
        >
          <span className="crt-title">{onAirTitle ?? t('tower.offAir')}</span>
        </div>
        <div className="hud-crt-label">{t('tower.nowOnTv')}</div>
      </div>
      <div className="hud-stats">
        <div className="hud-stat">
          <span className="muted">{t('tower.cash')}</span>
          <span data-testid="hud-cash">{formatMoney(player.cash)}</span>
        </div>
        <div className="hud-stat">
          <span className="muted">{t('tower.viewers')}</span>
          <span data-testid="hud-viewers">
            {report ? formatViewers(report.viewers) : t('tower.noData')}
          </span>
        </div>
        <div className="hud-stat">
          <span className="muted">{formatDateShort(state.day, lang)}</span>
          <span data-testid="hud-clock">{gameClockLabel(state)}</span>
        </div>
      </div>
    </div>
  );
}
