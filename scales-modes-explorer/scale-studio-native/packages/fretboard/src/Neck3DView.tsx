// React wrapper for the 3D neck: mounts it once, passes each new board to it.
import React, { useEffect, useRef } from 'react';
import { Neck3D, type Neck3DData } from './neck3d';

export interface Neck3DViewProps {
  data: Neck3DData;
  /** 100–300 */
  zoom?: number;
  onZoom?: (z: number) => void;
  onNoteClick?: (i: number, f: number) => void;
  onFretClick?: (f: number) => void;
}

export function Neck3DView({ data, zoom = 100, onZoom, onNoteClick, onFretClick }: Neck3DViewProps) {
  const host = useRef<HTMLDivElement>(null), neck = useRef<Neck3D | null>(null), cbs = useRef({ onZoom, onNoteClick, onFretClick });
  cbs.current = { onZoom, onNoteClick, onFretClick };
  useEffect(() => {
    const n = new Neck3D(host.current!, {
      onZoom: z => cbs.current.onZoom?.(z), onNoteClick: (i, f) => cbs.current.onNoteClick?.(i, f), onFretClick: f => cbs.current.onFretClick?.(f),
    });
    neck.current = n; return () => { n.dispose(); neck.current = null; };
  }, []);
  useEffect(() => { neck.current?.setZoom(zoom); }, [zoom]);
  useEffect(() => { neck.current?.update(data); }, [data]);
  return <div className="neck3d-host" ref={host} />;
}
