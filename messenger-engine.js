// প্রথমে কথোপকথন তৈরি
await set(conversationRef, conversationData);

// প্রত্যেক সদস্যের ব্যক্তিগত ইনবক্সে
// Conversation ID সংরক্ষণ
const indexUpdates = members.map(uid =>
  set(
    ref(
      databaseInstance,
      `userConversations/${uid}/${conversationId}`
    ),
    true
  )
);

await Promise.all(indexUpdates);

return {
  success: true,
  conversationId,
  type,
  members
};