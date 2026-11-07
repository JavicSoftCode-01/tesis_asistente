import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

class MockAudioContext {
  state = 'running';
  currentTime = 0;
  resume = vi.fn().mockResolvedValue(undefined);
  createOscillator = vi.fn().mockReturnValue({
    type: 'sine',
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  });
  createGain = vi.fn().mockReturnValue({
    gain: {
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  });
  destination = {};
}

class MockSpeechSynthesisUtterance {
  text = '';
  rate = 1.0;
  lang = 'es-EC';
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

if (typeof window !== 'undefined') {
  window.AudioContext = MockAudioContext as any;
  (window as any).webkitAudioContext = MockAudioContext as any;

  window.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance as any;

  window.speechSynthesis = {
    cancel: vi.fn(),
    speak: vi.fn((utterance: MockSpeechSynthesisUtterance) => {
      setTimeout(() => {
        if (utterance.onend) utterance.onend();
      }, 10);
    }),
  } as any;
}
