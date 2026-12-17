import { useState } from "react";
import type { Explorer } from "@music-lab/core";

type Props = {
  explorers: Explorer[];
  currentId: string | null;
  onPick: (id: string) => void;
  onCreate: (name: string) => void;
  onClose?: () => void;
};

export function ExplorerPicker({ explorers, currentId, onPick, onCreate, onClose }: Props) {
  const [name, setName] = useState("");
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-label="Who's playing?">
        <h2>Who's playing? 🎶</h2>
        {explorers.length > 0 && (
          <div className="explorer-list">
            {explorers.map(e => (
              <button key={e.explorer_id} className={"explorer " + (e.explorer_id === currentId ? "active" : "")} onClick={() => onPick(e.explorer_id)}>
                {e.display_name}
              </button>
            ))}
          </div>
        )}
        <form
          className="row"
          onSubmit={ev => {
            ev.preventDefault();
            if (name.trim()) onCreate(name);
          }}
        >
          <input className="text" placeholder="New explorer name" value={name} maxLength={40} onChange={e => setName(e.target.value)} />
          <button className="btn" type="submit" disabled={!name.trim()}>Add &amp; play</button>
        </form>
        <p className="tiny">Guest Explorers are saved on this device only. Roadschool Atlas family accounts are coming.</p>
        {onClose && currentId && <button className="btn secondary" onClick={onClose}>Close</button>}
      </div>
    </div>
  );
}
