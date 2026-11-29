
import { auth } from "./firebase-init.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const $ = id => document.getElementById(id);

onAuthStateChanged(auth, user => {
  if (!user) {
    location.replace("login.html");
    return;
  }
  if (!user.emailVerified) {
    location.replace("verify-email.html");
    return;
  }
  $("status").textContent = "Authenticated";
});

$("cores").textContent = navigator.hardwareConcurrency || "Unavailable";
$("memory").textContent = navigator.deviceMemory
  ? navigator.deviceMemory + " GB (approx.)"
  : "Unavailable";

$("run").addEventListener("click", async () => {
  const count = Number($("work").value);
  if (!Number.isSafeInteger(count) || count < 100000 || count > 50000000) {
    $("benchmarkResult").textContent =
      "১০০,০০০ থেকে ৫০,০০০,০০০ এর মধ্যে একটি সংখ্যা দিন।";
    return;
  }

  $("run").disabled = true;
  $("score").textContent = "Running";
  $("benchmarkResult").textContent = "Calculation চলছে...";

  await new Promise(resolve => setTimeout(resolve, 30));

  const start = performance.now();
  let result = 0;

  for (let i = 1; i <= count; i++) {
    result += Math.sqrt(i) * Math.sin(i);
  }

  const elapsed = performance.now() - start;
  const ops = Math.round(count / (elapsed / 1000));

  $("score").textContent = elapsed.toFixed(1) + " ms";
  $("benchmarkResult").textContent =
    "Calculation completed\n" +
    "Iterations: " + count.toLocaleString() + "\n" +
    "Time: " + elapsed.toFixed(2) + " ms\n" +
    "Approx. iterations/sec: " + ops.toLocaleString() + "\n" +
    "Result checksum: " + result.toFixed(5) + "\n\n" +
    "এটি আপনার ডিভাইসের ব্রাউজার Benchmark; Supercomputer score নয়।";

  $("run").disabled = false;
});

$("parallel").addEventListener("click", async () => {
  const output = $("parallelResult");
  const button = $("parallel");
  const workerCount = Math.max(
    1,
    Math.min(navigator.hardwareConcurrency || 2, 4)
  );

  if (!window.Worker || !window.Blob || !window.URL) {
    output.textContent = "এই ব্রাউজারে Web Worker সমর্থিত নয়।";
    return;
  }

  button.disabled = true;
  output.textContent = "Parallel tasks চলছে...";

  const workerCode = `
    self.onmessage = event => {
      const {start,end} = event.data;
      let total = 0;
      for(let i=start;i<end;i++){
        total += Math.sqrt(i) * Math.sin(i);
      }
      self.postMessage(total);
    };
  `;

  const blob = new Blob([workerCode], {type:"text/javascript"});
  const workerURL = URL.createObjectURL(blob);
  const totalItems = 2000000;
  const chunk = Math.ceil(totalItems / workerCount);
  const startTime = performance.now();

  try {
    const jobs = [];

    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(workerURL);
      const from = i * chunk;
      const to = Math.min(totalItems, from + chunk);

      jobs.push(new Promise((resolve, reject) => {
        worker.onmessage = event => {
          worker.terminate();
          resolve(event.data);
        };
        worker.onerror = error => {
          worker.terminate();
          reject(error);
        };
        worker.postMessage({start:from + 1,end:to + 1});
      }));
    }

    const results = await Promise.all(jobs);
    const elapsed = performance.now() - startTime;
    const sum = results.reduce((a,b) => a + b, 0);

    output.textContent =
      "Parallel calculation completed\n" +
      "Workers: " + workerCount + "\n" +
      "Total iterations: " + totalItems.toLocaleString() + "\n" +
      "Time: " + elapsed.toFixed(2) + " ms\n" +
      "Combined result: " + sum.toFixed(5);
  } catch (error) {
    output.textContent = "Worker Error: " + error.message;
  } finally {
    URL.revokeObjectURL(workerURL);
    button.disabled = false;
  }
});

$("logout").addEventListener("click", async () => {
  await signOut(auth);
  location.replace("login.html");
});
