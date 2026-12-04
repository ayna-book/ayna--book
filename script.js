// Registration Form Handler

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#registrationForm");

    if (!form) return;

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        const inputs = form.querySelectorAll("input");
        let isValid = true;

        inputs.forEach((input) => {
            if (!input.value.trim()) {
                input.style.borderColor = "red";
                isValid = false;
            } else {
                input.style.borderColor = "#ddd";
            }
        });

        if (!isValid) {
            alert("সব তথ্য সঠিকভাবে পূরণ করুন!");
            return;
        }

        alert("Registration সফল হয়েছে!");

        form.reset();
    });
});