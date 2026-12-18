export async function createPost(text, visibility) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  if (typeof text !== "string" || !text.trim()) {
    throw new Error("পোস্টের লেখা খালি রাখা যাবে না।");
  }

  if (!["public", "private"].includes(visibility)) {
    throw new Error("পোস্টের Privacy নির্বাচন সঠিক নয়: " + visibility);
  }

  const postData = {
    text: text.trim(),
    authorId: user.uid,
    authorEmail: user.email || "",
    visibility: visibility,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    const result = await addDoc(postsRef, postData);
    console.log("AYNA BOOK: Post published:", result.id);
    return result;
  } catch (error) {
    console.error("AYNA BOOK Post Error:", error.code, error.message);
    throw error;
  }
}