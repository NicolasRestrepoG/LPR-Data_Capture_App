import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CaptureScreen from './src/screens/CaptureScreen';
import CoverageScreen from './src/screens/CoverageScreen';
import ExportScreen from './src/screens/ExportScreen';
import GuideScreen from './src/screens/GuideScreen';
import LabelScreen from './src/screens/LabelScreen';
import ReviewScreen from './src/screens/ReviewScreen';
import SessionScreen from './src/screens/SessionScreen';
import { CaptureStoreProvider, useStore } from './src/store/CaptureStore';
import { C } from './src/theme';
import { CaptureRecord, PendingCapture } from './src/types';

/**
 * Six screens and one loop. A router would add a dependency and a place for the
 * pending capture to get lost between screens.
 *
 * The capture loop is the exception: the label form is presented *over* a
 * still-mounted camera rather than replacing it, so SAVE & NEXT returns to a
 * warm preview instead of paying camera start-up on all 240 photos.
 */
type Screen =
  | { name: 'session' }
  | { name: 'capture' }
  | { name: 'edit'; record: CaptureRecord; from: 'review' | 'session' }
  | { name: 'coverage' }
  | { name: 'review' }
  | { name: 'export' }
  | { name: 'guide' };

function Root() {
  const store = useStore();
  const [screen, setScreen] = useState<Screen>({ name: 'session' });
  const [pending, setPending] = useState<PendingCapture | null>(null);
  const [carriedPlate, setCarriedPlate] = useState<string | undefined>(undefined);

  if (!store.ready) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  const leaveCapture = () => {
    setPending(null);
    setCarriedPlate(undefined);
    setScreen({ name: 'session' });
  };

  switch (screen.name) {
    case 'capture':
      return (
        <>
          <CaptureScreen
            carriedPlate={carriedPlate}
            onBack={leaveCapture}
            onCaptured={setPending}
          />
          <Modal
            visible={pending !== null}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => setPending(null)}>
            {pending && (
              <LabelScreen
                mode={{ type: 'new', pending }}
                // §4 — SAVE & NEXT drops straight back to the live preview.
                onDone={() => {
                  setPending(null);
                  setCarriedPlate(undefined);
                }}
                onRetake={(plate) => {
                  setPending(null);
                  setCarriedPlate(plate || undefined);
                }}
              />
            )}
          </Modal>
        </>
      );

    case 'edit':
      return (
        <LabelScreen
          mode={{ type: 'edit', record: screen.record }}
          onDone={() =>
            setScreen(screen.from === 'review' ? { name: 'review' } : { name: 'session' })
          }
        />
      );

    case 'coverage':
      return <CoverageScreen onBack={() => setScreen({ name: 'session' })} />;

    case 'review':
      return (
        <ReviewScreen
          onBack={() => setScreen({ name: 'session' })}
          onEdit={(record) => setScreen({ name: 'edit', record, from: 'review' })}
        />
      );

    case 'export':
      return <ExportScreen onBack={() => setScreen({ name: 'session' })} />;

    case 'guide':
      return <GuideScreen onBack={() => setScreen({ name: 'session' })} />;

    default:
      return (
        <SessionScreen
          onStart={() => setScreen({ name: 'capture' })}
          onCoverage={() => setScreen({ name: 'coverage' })}
          onReview={() => setScreen({ name: 'review' })}
          onExport={() => setScreen({ name: 'export' })}
          onGuide={() => setScreen({ name: 'guide' })}
        />
      );
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CaptureStoreProvider>
        <StatusBar style="light" />
        <Root />
      </CaptureStoreProvider>
    </SafeAreaProvider>
  );
}
