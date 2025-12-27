import { Image } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.3;

type GallerySwipeCardProps = {
  image: MediaLibrary.Asset;
  onDelete: () => void;
  onKeep: () => void;
};

export function GallerySwipeCard({ image, onDelete, onKeep }: GallerySwipeCardProps) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
    })
    .onEnd((event) => {
      const shouldDismiss = Math.abs(event.translationX) > SWIPE_THRESHOLD;

      if (shouldDismiss) {
        // Swipe left = delete, swipe right = keep
        const direction = event.translationX < 0 ? -1 : 1;

        // Animate off screen
        translateX.value = withTiming(direction * SCREEN_WIDTH, { duration: 300 }, () => {
          opacity.value = 0;
          if (direction < 0) {
            runOnJS(onDelete)();
          } else {
            runOnJS(onKeep)();
          }
        });
      } else {
        // Return to center
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => {
    const rotation = (translateX.value / SCREEN_WIDTH) * 30; // Max 30 degrees rotation

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotation}deg` },
      ],
      opacity: opacity.value,
    };
  });

  const overlayStyle = useAnimatedStyle(() => {
    const isSwipingLeft = translateX.value < 0;
    const isSwipingRight = translateX.value > 0;
    const overlayOpacity = Math.min(Math.abs(translateX.value) / SWIPE_THRESHOLD, 0.8);

    return {
      backgroundColor: isSwipingLeft
        ? `rgba(239, 68, 68, ${overlayOpacity})` // Red for delete
        : isSwipingRight
          ? `rgba(34, 197, 94, ${overlayOpacity})` // Green for keep
          : 'transparent',
    };
  });

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.card, animatedStyle]}>
        <Image
          source={{ uri: image.uri }}
          style={styles.image}
          contentFit="contain"
          transition={200}
        />
        <Animated.View style={[styles.overlay, overlayStyle]} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
});
