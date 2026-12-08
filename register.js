
import { storage } from "./firebase.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// Profile photo upload
export async function uploadProfilePhoto(file, uid) {
  const imageRef = ref(
    storage,
    `profilePhotos/${uid}/profile.jpg`
  );

  await uploadBytes(imageRef, file);

  return await getDownloadURL(imageRef);
}
