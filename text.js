// Everything the participant reads. Translate the text between the quotes.
// Keep the words in {curly brackets} as they are: they are filled in automatically.
const TEXT = {
  // Simplified from the UWM IRB consent form ("Consent form_REV2.docx",
  // Dissertation Proposal folder). No payment or extra credit in this study.
  consent_html:
    "<div class='consent'>" +
    "<p class='note'>University of Wisconsin – Milwaukee<br>This consent form has been approved by the IRB for a one-year period.</p>" +
    "<h2>Consent to participate in research</h2>" +
    "<p><b>Study title:</b> Perception and production of spoken language<br>" +
    "<b>Principal Investigator:</b> Anne Pycha, Ph.D., Department of Linguistics, UWM<br>" +
    "<b>Researcher:</b> Emmanuel Appiah Gyasi, Department of Linguistics, UWM, eagyasi@uwm.edu</p>" +
    "<h3>What you will do</h3>" +
    "<p>You will answer two short questions about yourself (sex and age range). Then you will read short Ewe sentences aloud while your voice is recorded through your device's microphone. Please sit in a quiet place. The session takes about 15 to 20 minutes, and you may rest between parts.</p>" +
    "<p>Your participation is completely voluntary. You do not have to take part if you do not want to.</p>" +
    "<h3>Risks</h3>" +
    "<p>Some possible risks are boredom and fatigue, as in ordinary daily activities. There are no other known risks.</p>" +
    "<h3>Benefits</h3>" +
    "<p>You will not be paid for taking part. You will gain firsthand experience of a linguistic experiment, and your recordings will contribute to the linguistic description and understanding of Ewe.</p>" +
    "<h3>Costs</h3>" +
    "<p>Taking part costs you nothing.</p>" +
    "<h3>Confidentiality</h3>" +
    "<p>All information collected about you will be kept confidential to the extent permitted by law. Your name is not collected; your recordings are stored under a code number. Results are reported as a group or under a code, and you will not be identified personally. Only the research team has access to the data, although the UWM Institutional Review Board or federal agencies such as the Office for Human Research Protections may review the study's records. Information that could identify you will be destroyed after the study. Non-identifiable data may be kept to check the reported results and may be used in future studies.</p>" +
    "<h3>Stopping</h3>" +
    "<p>You may stop at any time, for any reason and without penalty, by closing this page. Stopping has no effect on your relationship with the researchers. Recordings made before you stop will be used in the research.</p>" +
    "<h3>Questions</h3>" +
    "<p>About the study, or to withdraw: Anne Pycha, Department of Linguistics, University of Wisconsin–Milwaukee, Johnston Hall 124, P.O. Box 413, Milwaukee, WI 53201, pycha@uwm.edu; or Emmanuel Appiah Gyasi, eagyasi@uwm.edu.</p>" +
    "<p>About your rights as a research participant, or to make a complaint: Institutional Review Board, Human Research Protection Program, Department of University Safety and Assurances, University of Wisconsin–Milwaukee, P.O. Box 413, Milwaukee, WI 53201, (414) 229-3173. The IRB may ask your name, but all complaints are kept in confidence.</p>" +
    "<p><b>Please continue only if you are a native speaker of Ewe, can read simple sentences, and are 18 years of age or older.</b></p>" +
    "<p>By clicking \"I Agree,\" you confirm that you have read this form and are 18 years of age or older, and you agree to take part in this study and to have your voice audio-recorded and used in the research. You are not giving up any of your legal rights.</p>" +
    "</div>",
  consent_button: "I Agree",
  test_note: "<p class='bad'>Test mode: nothing is uploaded and no participant number is used.</p>",

  // Shown first when the link is opened inside Facebook, Messenger, etc.
  in_app_html:
    "<h2>Please open this page in Safari or Chrome</h2>" +
    "<p>You opened the link inside another app. The recording may not work well here.</p>" +
    "<p>Tap the menu (<b>⋯</b> or <b>⋮</b>) at the edge of the screen and choose <b>Open in browser</b>.</p>" +
    "<p>Or copy the link and paste it into Safari or Chrome:</p>" +
    "<p><input class='study-link' id='study-link' readonly value=\"{link}\"></p>" +
    "<p><button type='button' class='jspsych-btn' id='copy-link'>Copy the link</button></p>" +
    "<p class='note'>If you cannot open it in another browser, you can continue here.</p>",
  in_app_copied: "Copied. Now paste it into Safari or Chrome",
  in_app_copy_failed: "Press and hold the link above to copy it",
  in_app_continue: "Continue here",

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
    "<p>Each sentence contains a word that may be unfamiliar to you. Many of these words were made up for this study. Do not worry about what they mean. Just say each one the way that feels natural to you. There are no right or wrong answers.</p>" +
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
  rest_html: "<p>You have finished Part {done} of 3.</p><p>Rest if you need to.</p>",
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
