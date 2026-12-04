import { game } from '../game';
import { DEV_MODE } from '../dev';
import { DEV_BALL_GRANT, DEV_DOLLAR_GRANT } from '../systems/dev';
import type { SaveData } from '../save/save';

export function DevPanel({ save }: { save: SaveData }) {
  if (!DEV_MODE) return null;
  return (
    <aside class="dev-panel">
      <div class="dev-title">DEV</div>
      <p>
        save v{save.version} · {save.residents.length} residents · {save.dex.caught.length} caught
      </p>
      <div class="dev-actions">
        <button onClick={() => game.devGrantResources()}>
          +{DEV_DOLLAR_GRANT}₽ · +{DEV_BALL_GRANT} balls
        </button>
        <button onClick={() => game.devLevelAll()}>Level all +1</button>
        <button onClick={() => game.devCareAll()}>Full care</button>
        <button onClick={() => game.startScout()}>Wild battle</button>
        <button onClick={() => game.devReset()}>Reset save</button>
      </div>
    </aside>
  );
}
