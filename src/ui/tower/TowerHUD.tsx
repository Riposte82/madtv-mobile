import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { gameClockLabel } from '../../engine/clock';
import { useDisplay } from '../format';
import { floorLabel, onAirProgramme, type TowerFloor } from './towerModel';

// A single transmission strip. The cash balance lives in the transport bar.
export function TowerHUD({ traveling, selected, inside }: {
  traveling: boolean; selected: TowerFloor; inside: boolean;
}) {
  const { state, t } = useGame();
  const { formatViewers, title } = useDisplay();
  const player = playerStation(state);
  const report = state.reports.at(-1);
  const channel = selected.channelIndex;
  const programme = channel !== null && selected.owned
    ? onAirProgramme(state, player, channel)
    : player.schedule.map((_, i) => onAirProgramme(state, player, i)).find(Boolean);

  return (
    <div className="tower-hud" data-testid="tower-hud">
      <span className="hud-crt-label" data-onair={!!programme}>{t('tower.nowOnTv')}</span>
      <span className="hud-stat" data-testid="hud-clock">{gameClockLabel(state)}</span>
      <span className="crt-title">{programme ? title(programme.title) : t('tower.offAir')}</span>
      <span className="stage-tip" role="status">
        {traveling ? <span className="tower-traveling">{t('tower.traveling')} {floorLabel(t, selected)}</span>
          : inside ? t('room.objects') : t('tower.hint')}
      </span>
      <span className="audience">{t('tower.viewers')} <strong data-testid="hud-viewers">
        {report ? formatViewers(report.viewers) : t('tower.noData')}
      </strong></span>
    </div>
  );
}
