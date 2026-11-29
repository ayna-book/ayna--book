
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
  }
});

let qubitCount = 1;
let gates = [];
let state = [];

function complex(re = 0, im = 0) {
  return {re, im};
}

function add(a,b) {
  return complex(a.re+b.re, a.im+b.im);
}

function multiply(a,b) {
  return complex(
    a.re*b.re-a.im*b.im,
    a.re*b.im+a.im*b.re
  );
}

function scale(a,n) {
  return complex(a.re*n,a.im*n);
}

function initialize() {
  qubitCount = Number($("qubits").value);
  gates = [];
  state = Array.from(
    {length:2 ** qubitCount},
    (_,i) => i === 0 ? complex(1,0) : complex(0,0)
  );
  populateQubits();
  renderCircuit();
  $("result").textContent = "Initial state: |0...0⟩";
}

function populateQubits() {
  const target = $("target");
  const control = $("control");
  target.innerHTML = "";
  control.innerHTML = "";

  for (let i=0;i<qubitCount;i++) {
    target.add(new Option("Qubit "+i,String(i)));
    control.add(new Option("Qubit "+i,String(i)));
  }
}

function applySingleGate(gate,q) {
  const stride = 2 ** q;
  const dimension = state.length;
  const output = state.map(() => complex(0,0));
  const invSqrt2 = 1 / Math.sqrt(2);

  for (let base=0;base<dimension;base+=stride*2) {
    for (let offset=0;offset<stride;offset++) {
      const i0 = base+offset;
      const i1 = i0+stride;
      const a = state[i0];
      const b = state[i1];

      if (gate==="X") {
        output[i0]=b;
        output[i1]=a;
      } else if (gate==="Y") {
        output[i0]=complex(b.im,-b.re);
        output[i1]=complex(-a.im,a.re);
      } else if (gate==="Z") {
        output[i0]=a;
        output[i1]=scale(b,-1);
      } else if (gate==="H") {
        output[i0]=scale(add(a,b),invSqrt2);
        output[i1]=scale(add(a,scale(b,-1)),invSqrt2);
      }
    }
  }
  state=output;
}

function applyCNOT(control,target) {
  if (control===target) {
    throw new Error("Control ও Target আলাদা Qubit হতে হবে।");
  }

  const output=state.map(() => complex(0,0));
  const controlMask=1 << control;
  const targetMask=1 << target;

  for (let i=0;i<state.length;i++) {
    const flip=(i & controlMask) ? (i ^ targetMask) : i;
    output[flip]=state[i];
  }
  state=output;
}

function runCircuit() {
  state=Array.from(
    {length:2 ** qubitCount},
    (_,i) => i===0 ? complex(1,0) : complex(0,0)
  );

  for (const gate of gates) {
    if (gate.type==="CNOT") {
      applyCNOT(gate.control,gate.target);
    } else {
      applySingleGate(gate.type,gate.target);
    }
  }
}

function renderCircuit() {
  if (!gates.length) {
    $("circuit").textContent="|0...0⟩ — Initial State";
    return;
  }

  $("circuit").textContent=gates.map((g,i) => {
    if (g.type==="CNOT") {
      return (i+1)+". CNOT (Q"+g.control+" → Q"+g.target+")";
    }
    return (i+1)+". "+g.type+" Gate → Qubit "+g.target;
  }).join("\n");
}

function probabilities() {
  return state.map((v,i) => ({
    basis:i.toString(2).padStart(qubitCount,"0"),
    probability:v.re*v.re+v.im*v.im
  }));
}

function showResults() {
  const rows=probabilities();
  const visible=rows.filter(x=>x.probability>0.000001);
  $("result").textContent =
    "Quantum State Probability\n\n"+
    visible.map(x =>
      "|"+x.basis+"⟩ : "+(x.probability*100).toFixed(4)+"%"
    ).join("\n")+
    "\n\nTotal states: "+state.length+
    "\nApplied gates: "+gates.length;
}

document.querySelectorAll("[data-gate]").forEach(button => {
  button.addEventListener("click",() => {
    gates.push({
      type:button.dataset.gate,
      target:Number($("target").value)
    });
    renderCircuit();
  });
});

$("cnot").addEventListener("click",() => {
  const control=Number($("control").value);
  const target=Number($("target").value);

  if (control===target) {
    alert("CNOT-এর Control ও Target আলাদা Qubit নির্বাচন করুন।");
    return;
  }

  gates.push({type:"CNOT",control,target});
  renderCircuit();
});

$("run").addEventListener("click",() => {
  try {
    runCircuit();
    showResults();
  } catch(error) {
    $("result").textContent="Simulation Error: "+error.message;
  }
});

$("measure").addEventListener("click",() => {
  runCircuit();

  const probs=probabilities();
  const random=Math.random();
  let total=0;
  let selected=probs[probs.length-1];

  for (const item of probs) {
    total+=item.probability;
    if (random<=total) {
      selected=item;
      break;
    }
  }

  $("result").textContent =
    "Measurement Result\n\n"+
    "Measured State: |"+selected.basis+"⟩\n"+
    "Probability: "+(selected.probability*100).toFixed(4)+"%\n\n"+
    "এটি একটি simulated measurement; প্রকৃত Quantum Hardware-এর ফল নয়।";
});

$("undo").addEventListener("click",() => {
  gates.pop();
  renderCircuit();
  $("result").textContent="শেষ Gate সরানো হয়েছে। আবার Run করুন।";
});

$("reset").addEventListener("click",initialize);
$("qubits").addEventListener("change",initialize);

$("logout").addEventListener("click",async() => {
  await signOut(auth);
  location.replace("login.html");
});

initialize();
