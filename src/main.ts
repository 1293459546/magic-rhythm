import { GameShell } from './core/GameShell';
import { Level1BladeCatch } from './levels/Level1BladeCatch';
import { Level2PanParry } from './levels/Level2PanParry';
import { Level3BossMosquito } from './levels/Level3BossMosquito';
import { Level4SlackMaster } from './levels/Level4SlackMaster';
import { Level5PptRush } from './levels/Level5PptRush';
import { Level6MonkeyClock } from './levels/Level6MonkeyClock';
import { Level7CanteenAuntie } from './levels/Level7CanteenAuntie';
import { Level8RooftopLaundry } from './levels/Level8RooftopLaundry';
import { Level9ElevatorHero } from './levels/Level9ElevatorHero';
import { Level10FridayRemix } from './levels/Level10FridayRemix';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('#game-canvas element not found');
  }

  const levels = [
    new Level1BladeCatch(),
    new Level2PanParry(),
    new Level3BossMosquito(),
    new Level4SlackMaster(),
    new Level5PptRush(),
    new Level6MonkeyClock(),
    new Level7CanteenAuntie(),
    new Level8RooftopLaundry(),
    new Level9ElevatorHero(),
    new Level10FridayRemix(),
  ];

  const shell = new GameShell(canvas, levels);

  // 兼容移动端 iOS Safari / Android / 微信内置 H5 浏览器的首次触摸与后台切回音频自动唤醒
  const unlockAudio = () => shell.audio.unlock();
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('touchend', unlockAudio, { passive: true });
  window.addEventListener('mousedown', unlockAudio, { passive: true });
  document.addEventListener('WeixinJSBridgeReady', unlockAudio, false);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      shell.audio.unlock();
    }
  });

  shell.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
