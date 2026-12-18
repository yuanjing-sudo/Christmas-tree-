import React from 'react';
import { X, Package, Droplets, Sparkles, Scissors, Shield, Sprout, Gift, Sun, Heart } from 'lucide-react';
import { InventoryItem } from '../types';

interface InventoryModalProps {
  inventory: InventoryItem[];
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({ inventory, onClose }) => {
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Droplets': return <Droplets className="w-5 h-5 text-blue-400" />;
      case 'Sparkles': return <Sparkles className="w-5 h-5 text-amber-400" />;
      case 'Scissors': return <Scissors className="w-5 h-5 text-emerald-400" />;
      case 'Shield': return <Shield className="w-5 h-5 text-purple-400" />;
      case 'Sprout': return <Sprout className="w-5 h-5 text-emerald-500" />;
      case 'Circle':
      case 'Star':
      case 'Bell':
      case 'Snowflake':
      case 'Award': return <Gift className="w-5 h-5 text-red-400" />;
      case 'Sun': return <Sun className="w-5 h-5 text-amber-300" />;
      case 'Heart': return <Heart className="w-5 h-5 text-pink-400" />;
      default: return <Package className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none">
      <div className="relative max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-white space-y-6 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Package className="w-6 h-6 text-amber-400" />
            <h2 className="text-lg font-bold">Inventory & Supplies</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-3 pr-1">
          {inventory.map((item) => (
            <div key={item.id} className="flex items-center justify-between bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-700">
                  {getIcon(item.icon)}
                </div>
                <div>
                  <div className="font-semibold text-sm text-slate-200">{item.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{item.description}</div>
                </div>
              </div>
              <div className="px-3 py-1 bg-slate-900 rounded-lg border border-slate-700 text-xs font-bold text-emerald-400">
                ×{item.count}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl transition-colors cursor-pointer text-sm shrink-0"
        >
          Close
        </button>
      </div>
    </div>
  );
};
