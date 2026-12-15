export const ACCEPTED_IMAGE_TYPES = {
    // Keep the wildcard separate so extensions remain a fallback for files without a reliable MIME type.
    "image/*": [],
    "image/webp": [".webp"],
    "image/gif": [".gif"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"]
};
