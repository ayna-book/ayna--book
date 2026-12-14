
/* =====================================================
   AYNA BOOK — FIREBASE STORAGE SECURITY RULES
===================================================== */

rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {

    match /posts/{userId}/{postId}/{fileName} {

      /* Authenticated users can view post media */

      allow read: if request.auth != null;

      /* Only owner can upload */

      allow create: if request.auth != null
        && request.auth.uid == userId
        && request.resource != null
        && request.resource.size > 0
        && request.resource.contentType != null
        && (
          (
            request.resource.contentType.matches('image/.*')
            && request.resource.size <= 10 * 1024 * 1024
          )
          ||
          (
            request.resource.contentType.matches('audio/.*')
            && request.resource.size <= 20 * 1024 * 1024
          )
          ||
          (
            request.resource.contentType.matches('video/.*')
            && request.resource.size <= 100 * 1024 * 1024
          )
        );

      /* Only owner can delete */

      allow delete: if request.auth != null
        && request.auth.uid == userId;

      /* No replacement */

      allow update: if false;
    }

    /* Deny every other path */

    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
