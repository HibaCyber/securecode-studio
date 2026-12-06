import { Shield, Swords } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { useMode } from '@/src/context/ModeContext';

export function SettingsModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { mode, setMode, workspaceName, setWorkspaceName, scansLeft } = useMode();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Workspace Settings</DialogTitle>
          <p className="text-xs text-[#a1a1aa]">
            Stage 1 local preferences. Account sync and Supabase persistence will connect in Stage 2.
          </p>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d4d4d8]">
              Workspace Name
            </label>
            <input
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[#121215] px-3 py-2 text-sm text-white focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d4d4d8]">
              Default Analysis Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('defensive')}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                  mode === 'defensive'
                    ? 'border-blue-500/60 bg-blue-500/15 text-blue-300'
                    : 'border-[var(--border-subtle)] bg-[#141418] text-[#a1a1aa] hover:text-white'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Defensive (Blue)
              </button>
              <button
                type="button"
                onClick={() => setMode('offensive')}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                  mode === 'offensive'
                    ? 'border-red-500/60 bg-red-500/15 text-red-300'
                    : 'border-[var(--border-subtle)] bg-[#141418] text-[#a1a1aa] hover:text-white'
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                Offensive (Red)
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[#121215] p-3 text-xs text-[#a1a1aa] space-y-1">
            <div className="flex items-center justify-between">
              <span>Daily Scan Allowance</span>
              <span className="font-mono tabular-nums text-white">{scansLeft} / 3 remaining</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Input Code Cap</span>
              <span className="font-mono tabular-nums text-white">20 KB static only</span>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
