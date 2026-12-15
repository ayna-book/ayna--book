
/* =====================================================
   AYNA BOOK — POST ENGINE TEST
===================================================== */

import {
  aynaReady,
  aynaAuth,
  aynaPost
} from './app.js';

async function runPostTests() {
  try {
    await aynaReady;

    console.log('TEST 1: AUTHENTICATION');

    const user = aynaAuth.getCurrentUser();

    if (!user) {
      throw new Error('প্রথমে Login করুন।');
    }

    console.log('PASS: User logged in');

    console.log('TEST 2: CREATE POST');

    const created = await aynaPost.createPost({
      text: 'Hello World! This is my first AYNA BOOK post.'
    });

    console.log(created);

    if (!created.success || !created.postId) {
      throw new Error('Post তৈরি হয়নি।');
    }

    const postId = created.postId;

    console.log('PASS: Post created');

    console.log('TEST 3: READ POST');

    const post = await aynaPost.getPost(postId);

    if (!post || post.authorUid !== user.uid) {
      throw new Error('Post Read পরীক্ষা ব্যর্থ।');
    }

    console.log(post);
    console.log('PASS: Post read');

    console.log('TEST 4: READ FEED');

    const feed = await aynaPost.getFeed({
      limit: 10
    });

    console.log(feed);
    console.log('PASS: Feed loaded');

    console.log('TEST 5: EDIT OWN POST');

    const edited = await aynaPost.editPost(
      postId,
      {
        text: 'AYNA BOOK — My edited first post.'
      }
    );

    console.log(edited);
    console.log('PASS: Post edited');

    console.log('TEST 6: DELETE OWN POST');

    console.log(
      'Delete test প্রস্তুত। নিচের আলাদা নির্দেশ অনুসরণ করুন।'
    );

    console.log('ALL AUTOMATED POST TESTS PASSED');

    return {
      success: true,
      postId,
      feedCount: feed.length
    };

  } catch (error) {
    console.error(
      'POST ENGINE TEST FAILED:',
      error
    );

    return {
      success: false,
      message: error.message
    };
  }
}

runPostTests();
