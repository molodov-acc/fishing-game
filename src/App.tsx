import { useState } from 'react';
import FishingCanvas from './components/FishingCanvas';
import HUD from './components/HUD';
import LocationSelect from './components/LocationSelect';
import StartScreen from './components/StartScreen';

type Screen = 'start' | 'locations' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('start');

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-slate-950">
      {screen === 'start' ? (
        <StartScreen onStart={() => setScreen('locations')} />
      ) : screen === 'locations' ? (
        <LocationSelect onBack={() => setScreen('start')} onStart={() => setScreen('game')} />
      ) : (
        <>
          <FishingCanvas />
          <HUD />
        </>
      )}
    </main>
  );
}
