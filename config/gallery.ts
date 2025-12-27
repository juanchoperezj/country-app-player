export const GALLERY_CONFIG = {
  // Number of images to mark before showing deletion confirmation
  BATCH_DELETE_SIZE: parseInt(process.env.EXPO_PUBLIC_BATCH_DELETE_SIZE || '10', 10),

  // Number of images to load per batch for performance
  IMAGES_PER_BATCH: parseInt(process.env.EXPO_PUBLIC_IMAGES_PER_BATCH || '20', 10),

  // Maximum number of deletion batches to keep for undo
  MAX_UNDO_BATCHES: parseInt(process.env.EXPO_PUBLIC_MAX_UNDO_BATCHES || '5', 10),
} as const;
