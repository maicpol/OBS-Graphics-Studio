import React, { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, type BroadcastSyncMessage, type OutputState } from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from './BroadcastStage';

/**
 * Dedicated transparent broadcast output route (/output) for OBS Browser Source.
 * - Zero toolbars, zero editor controls, zero visible cursor.
 * - Pure transparent background.
 * - Server-mediated Socket.IO sync (works across isolated Chromium instances).
 */
export const OutputRenderer: React.FC = () => {
  const [outputState, setOutputState] = useState<OutputState>({
    resolution: DEFAULT_SETTINGS.resolution,
    elements: [],
    activeStates: {},
    transition: { type: 'fade', duration: 0.5 },
    updatedAt: Date.now(),
  });

  useEffect(() => {
    document.documentElement.classList.add('ogs-output-mode');
    document.body.classList.add('ogs-output-mode');

    const socket = getStudioSocket();
    const handleSync = (msg: BroadcastSyncMessage) => {
      if (msg.state) {
        setOutputState(msg.state);
      }
    };
    socket.on('broadcast:sync', handleSync);
    socket.on('connect', () => socket.emit('output:requestSync'));
    socket.emit('output:requestSync');

    // Initial hydration fallback via REST
    fetch('/api/output/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setOutputState(data as OutputState);
      })
      .catch(() => {});

    return () => {
      socket.off('broadcast:sync', handleSync);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      <BroadcastStage
        elements={outputState.elements}
        resolution={outputState.resolution}
        activeStates={outputState.activeStates}
        mode="output"
        transparent
      />
    </div>
  );
};
