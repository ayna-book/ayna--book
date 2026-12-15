async function listMyConversations() {
  const user = requireUser();

  // শুধু নিজের ইনবক্সের তালিকা পড়বে
  const indexRef = ref(
    databaseInstance,
    `userConversations/${user.uid}`
  );

  const indexSnapshot = await get(indexRef);

  if (!indexSnapshot.exists()) {
    return [];
  }

  const conversationIds = [];

  indexSnapshot.forEach(child => {
    if (child.val() === true) {
      conversationIds.push(child.key);
    }
  });

  // প্রতিটি Conversation-এর তথ্য সংগ্রহ
  const results = await Promise.all(
    conversationIds.map(async conversationId => {
      const conversationRef = ref(
        databaseInstance,
        `conversations/${conversationId}`
      );

      const snapshot = await get(conversationRef);

      if (!snapshot.exists()) {
        return null;
      }

      const conversation = snapshot.val();

      if (conversation.members?.[user.uid] !== true) {
        return null;
      }

      return {
        id: conversationId,
        ...conversation
      };
    })
  );

  return results
    .filter(Boolean)
    .sort((a, b) => {
      const timeA = a.lastMessageAt || a.createdAt || 0;
      const timeB = b.lastMessageAt || b.createdAt || 0;

      return timeB - timeA;
    });
}