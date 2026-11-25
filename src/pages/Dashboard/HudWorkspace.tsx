import React from 'react';
import { InsightPanel } from '../../components/HUD/InsightPanel.tsx';
import { CinematicJarvisLayout } from '../../components/HUD/layouts/CinematicJarvisLayout.tsx';
import { CommandCenterLayout } from '../../components/HUD/layouts/CommandCenterLayout.tsx';
import { MinimalFuturisticLayout } from '../../components/HUD/layouts/MinimalFuturisticLayout.tsx';
import { NeuralCoreLayout } from '../../components/HUD/layouts/NeuralCoreLayout.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';

interface HudWorkspaceProps {
  showInsightPanel: boolean;
}

export const HudWorkspace: React.FC<HudWorkspaceProps> = ({ showInsightPanel }) => {
  const { preferences } = useFaiza();
  const activeDesign = preferences.uiDesign || 'cinematic';

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {activeDesign === 'minimal' && <MinimalFuturisticLayout />}
      {activeDesign === 'neural' && <NeuralCoreLayout />}
      {activeDesign === 'command' && <CommandCenterLayout />}
      {(activeDesign === 'cinematic' ||
        !['minimal', 'neural', 'command'].includes(activeDesign)) && <CinematicJarvisLayout />}

      {showInsightPanel && activeDesign !== 'command' && activeDesign !== 'cinematic' && (
        <InsightPanel />
      )}
    </div>
  );
};
