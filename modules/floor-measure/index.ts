import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';
import type { ComponentType, Ref } from 'react';
import type { NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';

export type MeasureEvent = { ready: boolean; tracking: boolean; corners: { x: number; z: number }[]; live?: number };
export type FloorMeasureHandle = { addCorner(): Promise<boolean>; undo(): Promise<void>; reset(): Promise<void> };
type Props = { ref?: Ref<FloorMeasureHandle>; style?: StyleProp<ViewStyle>; onChange?: (e: NativeSyntheticEvent<MeasureEvent>) => void };

export const FloorMeasureView = requireNativeViewManager('FloorMeasure') as ComponentType<Props>;
export const measureSupported: boolean = requireNativeModule('FloorMeasure').isSupported;
