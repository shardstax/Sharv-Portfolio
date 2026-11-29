import type { LabSound } from '../sound';

export function SoundControls({ sound }: { sound: LabSound }) {
  return (
    <button type="button" aria-label="Sound" aria-pressed={sound.enabled} onClick={sound.toggle}>
      <span className="lab-spectrum" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="lab-sound-label">Sound {sound.enabled ? 'on' : 'off'}</span>
    </button>
  );
}
