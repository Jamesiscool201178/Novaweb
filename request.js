
const form = document.getElementById("projectForm");
const message = document.getElementById("formMessage");
const fileInput = document.getElementById("references");
const fileList = document.getElementById("fileList");

const BUCKET = "project-references";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 4;

function showFormMessage(text, success = false) {
    message.textContent = text;
    message.style.color = success ? "#4ade80" : "#f87171";
}

fileInput.addEventListener("change", () => {
    fileList.innerHTML = "";

    const files = Array.from(fileInput.files);

    if (files.length > MAX_FILES) {
        showFormMessage("Please choose no more than 4 images.");
        fileInput.value = "";
        return;
    }

    for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
            showFormMessage(`${file.name} is larger than 5 MB.`);
            fileInput.value = "";
            fileList.innerHTML = "";
            return;
        }

        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
            showFormMessage(`${file.name} is not a supported image.`);
            fileInput.value = "";
            fileList.innerHTML = "";
            return;
        }

        const item = document.createElement("div");
        item.textContent = file.name;
        fileList.appendChild(item);
    }

    showFormMessage("");
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!window.supabaseClient) {
        showFormMessage("Supabase has not loaded. Please refresh the page.");
        return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton.innerHTML;

    submitButton.disabled = true;
    submitButton.textContent = "Sending request...";

    try {
        const formData = new FormData(form);
        const files = Array.from(fileInput.files);

        if (files.length > MAX_FILES) {
            throw new Error("You can upload a maximum of 4 images.");
        }

        const requestId = crypto.randomUUID();
        const referencePaths = [];

        for (const file of files) {
            if (file.size > MAX_FILE_SIZE) {
                throw new Error(`${file.name} is larger than 5 MB.`);
            }

            if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
                throw new Error(`${file.name} is not a supported image.`);
            }

            const extension = file.type === "image/jpeg"
                ? "jpg"
                : file.type.split("/")[1];

            const filePath = `${requestId}/${crypto.randomUUID()}.${extension}`;

            const { error: uploadError } = await supabaseClient
                .storage
                .from(BUCKET)
                .upload(filePath, file, {
                    contentType: file.type,
                    upsert: false
                });

            if (uploadError) {
                throw uploadError;
            }

            referencePaths.push(filePath);
        }

        const request = {
            id: requestId,
            name: formData.get("name").trim(),
            email: formData.get("email").trim(),
            discord: formData.get("discord").trim() || null,
            website_name: formData.get("website_name").trim(),
            website_type: formData.get("website_type"),
            budget: formData.get("budget"),
            description: formData.get("description").trim(),
            deadline: formData.get("deadline") || null,
            reference_paths: referencePaths
        };

        const { error: insertError } = await supabaseClient
            .from("project_requests")
            .insert(request);

        if (insertError) {
            throw insertError;
        }

        form.reset();
        fileList.innerHTML = "";

        showFormMessage(
            "Your project request has been sent successfully! Thank you for choosing NovaWeb.",
            true
        );

    } catch (error) {
        console.error("NovaWeb request error:", error);

        showFormMessage(
            error.message || "Something went wrong. Please try again."
        );

    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonText;
    }
});
