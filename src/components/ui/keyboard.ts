import { useEffect, type RefObject } from 'react';
import { Keyboard, type ScrollViewInstance } from 'react-native';

/**
 * Chat threads with the input bar under them (Echo, messages, spot follow-ups): when the keyboard opens, the thread
 * shrinks above it, so scroll to the latest message instead of leaving it behind the input.
 */
export function useScrollToEndOnKeyboard(scroll: RefObject<ScrollViewInstance | null>) {
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, [scroll]);
}
