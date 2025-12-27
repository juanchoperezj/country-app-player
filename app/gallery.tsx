import * as MediaLibrary from 'expo-media-library';
import { router, Stack } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { GallerySwipeCard } from '~/components/gallery/swipe-card';
import { ActivityIndicator } from '~/components/nativewindui/ActivityIndicator';
import { Button } from '~/components/nativewindui/Button';
import { Text } from '~/components/nativewindui/Text';
import EmptyState from '~/components/ui/empty-state';
import { GALLERY_CONFIG } from '~/config/gallery';

type DeletedBatch = {
  assets: MediaLibrary.Asset[];
  timestamp: number;
};

export default function GalleryScreen() {
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();
  const [images, setImages] = useState<MediaLibrary.Asset[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [endCursor, setEndCursor] = useState<string | undefined>();

  // Deletion state
  const [markedForDeletion, setMarkedForDeletion] = useState<MediaLibrary.Asset[]>([]);
  const [deletedBatches, setDeletedBatches] = useState<DeletedBatch[]>([]);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Load images from gallery
  const loadImages = useCallback(
    async (after?: string) => {
      if (!permissionResponse?.granted) return;

      setLoading(true);
      try {
        const result = await MediaLibrary.getAssetsAsync({
          first: GALLERY_CONFIG.IMAGES_PER_BATCH,
          after,
          mediaType: 'photo',
          sortBy: MediaLibrary.SortBy.creationTime,
        });

        setImages((prev) => (after ? [...prev, ...result.assets] : result.assets));
        setEndCursor(result.endCursor);
        setHasMore(result.hasNextPage);
      } catch (error) {
        Alert.alert('Error', 'Failed to load images from gallery');
        console.error(error);
      } finally {
        setLoading(false);
      }
    },
    [permissionResponse?.granted]
  );

  // Initial load
  useEffect(() => {
    if (permissionResponse?.granted) {
      loadImages();
    }
  }, [permissionResponse?.granted, loadImages]);

  // Load more images when approaching the end
  useEffect(() => {
    const remainingImages = images.length - currentIndex;
    if (remainingImages <= 5 && hasMore && !loading && endCursor) {
      loadImages(endCursor);
    }
  }, [currentIndex, images.length, hasMore, loading, endCursor, loadImages]);

  // Check for batch deletion confirmation
  useEffect(() => {
    if (
      markedForDeletion.length > 0 &&
      markedForDeletion.length % GALLERY_CONFIG.BATCH_DELETE_SIZE === 0
    ) {
      setShowConfirmation(true);
    }
  }, [markedForDeletion.length]);

  const handleDelete = useCallback(() => {
    const currentImage = images[currentIndex];
    if (!currentImage) return;

    setMarkedForDeletion((prev) => [...prev, currentImage]);
    setCurrentIndex((prev) => prev + 1);
  }, [images, currentIndex]);

  const handleKeep = useCallback(() => {
    setCurrentIndex((prev) => prev + 1);
  }, []);

  const confirmBatchDeletion = useCallback(async () => {
    setShowConfirmation(false);

    try {
      const batchToDelete = markedForDeletion.slice(
        markedForDeletion.length - GALLERY_CONFIG.BATCH_DELETE_SIZE
      );

      // Delete the batch
      await MediaLibrary.deleteAssetsAsync(batchToDelete);

      // Store for undo
      const newBatch: DeletedBatch = {
        assets: batchToDelete,
        timestamp: Date.now(),
      };

      setDeletedBatches((prev) => {
        const updated = [newBatch, ...prev];
        return updated.slice(0, GALLERY_CONFIG.MAX_UNDO_BATCHES);
      });

      // Remove from images and marked list
      setImages((prev) => prev.filter((img) => !batchToDelete.find((del) => del.id === img.id)));
      setMarkedForDeletion((prev) =>
        prev.filter((img) => !batchToDelete.find((del) => del.id === img.id))
      );

      // Adjust current index
      setCurrentIndex((prev) => Math.max(0, prev - GALLERY_CONFIG.BATCH_DELETE_SIZE));

      Alert.alert('Success', `${GALLERY_CONFIG.BATCH_DELETE_SIZE} images deleted`);
    } catch (error) {
      Alert.alert('Error', 'Failed to delete images');
      console.error(error);
    }
  }, [markedForDeletion]);

  const cancelBatchDeletion = useCallback(() => {
    setShowConfirmation(false);
    // Unmark the last batch
    setMarkedForDeletion((prev) => prev.slice(0, -GALLERY_CONFIG.BATCH_DELETE_SIZE));
  }, []);

  const handleUndo = useCallback(async () => {
    if (deletedBatches.length === 0) {
      Alert.alert('Info', 'Nothing to undo');
      return;
    }

    Alert.alert(
      'Undo Deletion',
      'Unfortunately, deleted images cannot be restored from the device trash. This feature would require system-level recovery.',
      [{ text: 'OK' }]
    );
  }, [deletedBatches]);

  // Request permission screen
  if (!permissionResponse) {
    return <ActivityIndicator />;
  }

  if (!permissionResponse.granted) {
    return (
      <View className="flex-1 items-center justify-center p-4">
        <Stack.Screen options={{ title: 'Gallery' }} />
        <EmptyState
          title="Gallery Permission Required"
          description="This app needs access to your photos to help you manage your gallery"
        />
        <Button onPress={requestPermission} className="mt-4">
          <Text>Grant Permission</Text>
        </Button>
      </View>
    );
  }

  const currentImage = images[currentIndex];

  // Confirmation Modal
  if (showConfirmation) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-4">
        <Stack.Screen options={{ title: 'Confirm Deletion' }} />
        <View className="w-full max-w-sm rounded-lg bg-card p-6">
          <Text className="mb-4 text-center text-xl font-bold">Confirm Deletion</Text>
          <Text className="mb-6 text-center">
            Delete {GALLERY_CONFIG.BATCH_DELETE_SIZE} marked images?
          </Text>
          <View className="flex-row gap-4">
            <Button onPress={cancelBatchDeletion} variant="secondary" className="flex-1">
              <Text>Cancel</Text>
            </Button>
            <Button onPress={confirmBatchDeletion} className="flex-1">
              <Text>Delete</Text>
            </Button>
          </View>
        </View>
      </View>
    );
  }

  // Loading state
  if (loading && images.length === 0) {
    return (
      <View className="flex-1">
        <Stack.Screen options={{ title: 'Gallery' }} />
        <ActivityIndicator />
      </View>
    );
  }

  // No images state
  if (!currentImage && images.length === 0) {
    return (
      <View className="flex-1">
        <Stack.Screen options={{ title: 'Gallery' }} />
        <EmptyState title="No Images" description="Your gallery is empty" />
      </View>
    );
  }

  // Completed state
  if (!currentImage && currentIndex >= images.length) {
    return (
      <View className="flex-1 items-center justify-center p-4">
        <Stack.Screen options={{ title: 'Completed' }} />
        <EmptyState
          title="All Done!"
          description={`You've reviewed all images\n${markedForDeletion.length} marked for deletion`}
        />
        <View className="mt-4 flex-row gap-4">
          {markedForDeletion.length > 0 && (
            <Button onPress={confirmBatchDeletion}>
              <Text>Delete Remaining ({markedForDeletion.length})</Text>
            </Button>
          )}
          <Button onPress={() => router.back()} variant="secondary">
            <Text>Go Back</Text>
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: `Gallery (${currentIndex + 1}/${images.length})`,
          headerRight: () =>
            deletedBatches.length > 0 ? (
              <Button onPress={handleUndo} variant="plain" size="sm">
                <Text>Undo</Text>
              </Button>
            ) : null,
        }}
      />

      {/* Progress indicator */}
      <View className="bg-muted px-4 py-2">
        <Text className="text-center text-sm">{markedForDeletion.length} marked for deletion</Text>
      </View>

      {/* Main swipe area */}
      <View className="flex-1">
        {currentImage && (
          <GallerySwipeCard image={currentImage} onDelete={handleDelete} onKeep={handleKeep} />
        )}
      </View>

      {/* Action buttons */}
      <View className="flex-row gap-4 p-4">
        <Button onPress={handleDelete} className="flex-1 bg-destructive" size="lg">
          <Text className="font-bold text-destructive-foreground">DELETE</Text>
        </Button>
        <Button onPress={handleKeep} className="flex-1 bg-green-600" size="lg">
          <Text className="font-bold text-white">KEEP</Text>
        </Button>
      </View>
    </View>
  );
}
