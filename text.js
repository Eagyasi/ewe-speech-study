// Everything the participant reads. Translate the text between the quotes.
// Keep the words in {curly brackets} as they are: they are filled in automatically.
const TEXT = {
  // The Gurune study's consent text, adapted to Ewe, without the compensation sentences.
  consent_html:
    "<h2>Ewe production study</h2>" +
    "<p>You are invited to participate in a speech production research study. During this session, you will be asked to read short sentences and record your voice via your microphone.</p>" +
    "<p>Your audio recordings will be de-identified, and no personal information will be linked to them. All data are stored securely and kept strictly confidential. Participation carries no known risks.</p>" +
    "<p>Participation is completely voluntary—you may withdraw at any time by closing your browser.</p>" +
    "<p>The study takes about 15 to 20 minutes.</p>" +
    "<p><b>Please continue only if you are a native speaker of Ewe and can read simple sentences.</b></p>" +
    "<p>By clicking \"I Agree,\" you confirm that you are at least 18 years old and consent to participate and have your voice recorded.</p>",
  consent_button: "I Agree",
  test_note: "<p class='bad'>Test mode: nothing is uploaded and no participant number is used.</p>",

  number_wait: "One moment…",

  about_html: "<p>Two short questions about you.</p>",
  about_sex: "Sex",
  about_female: "Female",
  about_male: "Male",
  about_age: "Age",
  about_choose: "Choose…",
  about_button: "Continue",

  mic_html:
    "<p>This study records your voice.</p>" +
    "<p>Please find a quiet place. Hold the phone or sit about a hand's length from the microphone.</p>" +
    "<p>Please do not use Bluetooth earphones: use the phone's or computer's own microphone, or a wired one.</p>" +
    "<p>On a phone, please turn on <b>Do Not Disturb</b> so calls, alarms and messages do not interrupt the recording.</p>" +
    "<p>When your device asks for the microphone, choose <b>Allow</b>.</p>",
  mic_button: "Turn on microphone",
  mic_wait: "Waiting for the microphone…",
  mic_error_html:
    "<p>The microphone could not be turned on.</p>" +
    "<p>Check that this page is allowed to use the microphone, then try again.</p>",
  mic_retry: "Try again",
  unsupported_html:
    "<p>This browser cannot record audio.</p>" +
    "<p>Please open the link in Chrome, Firefox, or Safari and make sure the address starts with https.</p>",

  instructions_html:
    "<p>A sentence will appear on the screen.</p>" +
    "<p>Read it aloud once, in your normal voice.</p>" +
    "<p><b>Do not pause between words.</b></p>" +
    "<p>If you pause or make a mistake, tap <b>Read it again</b>.</p>" +
    "<p><b>Please tap Done after each reading.</b></p>",
  instructions_button: "Continue",

  check_html:
    "<p>First we set the sound level.</p>" +
    "<p>On the next screen, read the sentence aloud in the same voice you will use for the whole study. Then tap <b>Done</b>.</p>",
  check_button: "Start",
  check_fail_html:
    "<p>We could not hear you.</p>" +
    "<p>Move closer to the microphone and read the sentence aloud again.</p>",
  check_retry: "Try again",

  practice_intro_html:
    "<p>Now two practice sentences.</p>" +
    "<p>After each one you can listen to yourself. If it is too quiet or noisy, record it again.</p>",
  practice_button: "Continue",
  record_again: "Record again",
  accept: "It sounds fine",

  block_html: "<p>Part {part} of 3.</p><p>Read each sentence aloud. <b>Do not pause between words.</b></p><p><b>Please tap Done after each reading.</b></p>",
  rest_html: "<p>You have finished {done} of {total}.</p><p>Rest if you need to.</p>",
  block_button: "Start",

  no_pause: "Do not pause between words.",
  read_again: "Read it again",
  empty_html: "<p>We did not hear you.</p><p>Please read it again.</p>",
  empty_button: "Read it again",
  interrupted_html:
    "<p>The recording was interrupted (for example by a call, an alarm or a message).</p>" +
    "<p>Tap <b>Continue</b>, then read the sentence again.</p>",
  interrupted_button: "Continue",
  interrupted_again_html:
    "<p>The microphone is still not working.</p>" +
    "<p>Close any call, alarm or app that is using sound, then tap <b>Try again</b>.</p>",
  interrupted_retry: "Try again",

  recording: "recording",
  done: "Done",

  saving_html: "<p>Sending your recordings.</p><p>Please keep this page open.</p><p class='note'>{sent} of {total} sent</p>",
  failed_html:
    "<p>Files not sent: {n}.</p>" +
    "<p>Check your internet connection, keep this page open, and try again.</p>",
  failed_button: "Try again",
  failed_skip: "Save the files on this device instead",

  end_html: "<h2>Thank you.</h2><p>Your recordings have been saved. You can close this page.</p>",
  end_code_html: "<p>Your code is <b>{code}</b>. Keep it in case you need to contact the researcher.</p>",
  end_test_html:
    "<h2>Test finished</h2>" +
    "<p>Test mode: nothing was uploaded. Listen to the recordings below to check the sound.</p>",
  download_data: "Download the trial data (CSV)",
  download: "download"
};
