<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AYNA BOOK — Sign Up</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      background-color: #060d21;
      color: #ffffff;
      font-family: Arial, "Noto Sans Bengali", sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 16px;
    }
    .form-box {
      width: 100%;
      max-width: 460px;
      background: #0d1d3d;
      border: 1px solid #f5c842;
      border-radius: 14px;
      padding: 20px;
      box-sizing: border-box;
    }
    .pass-row {
      display: flex;
      gap: 8px;
      margin-top: 6px;
    }
    .pass-row input {
      flex: 1;
      min-width: 0;
      padding: 10px;
      border-radius: 8px;
      border: 1px solid #6782b8;
      background: #050b18;
      color: #fff;
    }
    .pass-row button {
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid #f5c842;
      background: #1a356b;
      color: #ffe875;
      font-weight: bold;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <form class="form-box" id="signupForm">
    <h2>Create New Account (AI Voice Guard)</h2>
    <label for="regPass">৪. পাসওয়ার্ড (Password)</label>
    <div class="pass-row">
      <input id="regPass" type="password" placeholder="কমপক্ষে ৬ অক্ষর" />
      <button type="button" id="togglePassBtn">👁️ দেখান</button>
    </div>
  </form>
</body>
</html>