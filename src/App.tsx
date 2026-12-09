import FishingCanvas from './components/FishingCanvas';
import HUD from './components/HUD';

export default function App() {
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-slate-950">
      <FishingCanvas />
      <HUD />
    </main>
  );
}
