const appState = {
	currentPacket: '',
	originalMessage: '',
	selectedAlgorithm: 'md5'
};

const elements = {
	senderMessage: document.getElementById('senderMessage'),
	receiverPacket: document.getElementById('receiverPacket'),
	packetPreview: document.getElementById('packetPreview'),
	senderStatus: document.getElementById('senderStatus'),
	receiverStatus: document.getElementById('receiverStatus'),
	selectedAlgorithmBadge: document.getElementById('selectedAlgorithmBadge'),
	casesContainer: document.getElementById('casesContainer'),
	resultTitle: document.getElementById('resultTitle'),
	resultSummary: document.getElementById('resultSummary'),
	verificationBadge: document.getElementById('verificationBadge'),
	algorithmUsed: document.getElementById('algorithmUsed'),
	receivedMD: document.getElementById('receivedMD'),
	computedMD: document.getElementById('computedMD'),
	generateButton: document.getElementById('generateButton'),
	sendButton: document.getElementById('sendButton'),
	verifyButton: document.getElementById('verifyButton')
};

const algorithmLabels = {
	md5: 'MD5',
	sha1: 'SHA-1'
};

const algorithmInputs = Array.from(document.querySelectorAll('input[name="algo"]'));

function getSelectedAlgorithm() {
	return document.querySelector('input[name="algo"]:checked').value;
}

function computeDigest(message, algorithm) {
	return algorithm === 'md5'
		? CryptoJS.MD5(message).toString()
		: CryptoJS.SHA1(message).toString();
}

function buildPacket(message, algorithm) {
	return JSON.stringify(
		{
			algorithm,
			message,
			digest: computeDigest(message, algorithm),
			generatedAt: new Date().toISOString()
		},
		null,
		2
	);
}

function setStatus(element, label, tone) {
	element.textContent = label;
	element.className = `status-pill ${tone}`;
}

function updateAlgorithmBadge() {
	appState.selectedAlgorithm = getSelectedAlgorithm();
	elements.selectedAlgorithmBadge.textContent = algorithmLabels[appState.selectedAlgorithm];
}

function resetVerificationPanel() {
	elements.casesContainer.classList.add('hidden');
	elements.resultTitle.textContent = 'Awaiting verification';
	elements.resultSummary.textContent = 'Run verification to compare the transmitted digest against a newly computed digest.';
	elements.algorithmUsed.textContent = '-';
	elements.receivedMD.textContent = '-';
	elements.computedMD.textContent = '-';
	setStatus(elements.verificationBadge, 'No result', 'neutral');
}

function parsePacket(packetText) {
	try {
		const parsedPacket = JSON.parse(packetText);

		if (
			!parsedPacket ||
			typeof parsedPacket.message !== 'string' ||
			typeof parsedPacket.digest !== 'string' ||
			!algorithmLabels[parsedPacket.algorithm]
		) {
			return null;
		}

		return parsedPacket;
	} catch {
		return null;
	}
}

function generatePacket() {
	const message = elements.senderMessage.value;

	if (!message.trim()) {
		elements.packetPreview.textContent = 'Enter a message before generating a digest.';
		setStatus(elements.senderStatus, 'Message required', 'warning');
		appState.currentPacket = '';
		resetVerificationPanel();
		return;
	}

	updateAlgorithmBadge();

	appState.originalMessage = message;
	appState.currentPacket = buildPacket(message, appState.selectedAlgorithm);
	elements.packetPreview.textContent = appState.currentPacket;

	setStatus(elements.senderStatus, 'Packet generated', 'info');
	setStatus(elements.receiverStatus, 'Ready to receive', 'neutral');
	resetVerificationPanel();
}

function sendPacket() {
	if (!appState.currentPacket) {
		generatePacket();
	}

	if (!appState.currentPacket) {
		return;
	}

	elements.receiverPacket.value = appState.currentPacket;
	setStatus(elements.receiverStatus, 'Packet received', 'info');
}

function verifyPacket() {
	const packetText = elements.receiverPacket.value.trim();
	const parsedPacket = parsePacket(packetText);

	if (!parsedPacket) {
		elements.casesContainer.classList.remove('hidden');
		elements.resultTitle.textContent = 'Invalid packet format';
		elements.resultSummary.textContent = 'The receiver expects a structured JSON packet containing the message, digest, and algorithm.';
		elements.algorithmUsed.textContent = '-';
		elements.receivedMD.textContent = '-';
		elements.computedMD.textContent = '-';
		setStatus(elements.verificationBadge, 'Rejected', 'danger');
		setStatus(elements.receiverStatus, 'Packet rejected', 'danger');
		return;
	}

	const computedDigest = computeDigest(parsedPacket.message, parsedPacket.algorithm);
	const digestMatches = computedDigest === parsedPacket.digest;
	const messageChanged = appState.originalMessage !== '' && parsedPacket.message !== appState.originalMessage;

	elements.casesContainer.classList.remove('hidden');
	elements.algorithmUsed.textContent = algorithmLabels[parsedPacket.algorithm];
	elements.receivedMD.textContent = parsedPacket.digest;
	elements.computedMD.textContent = computedDigest;

	if (digestMatches) {
		elements.resultTitle.textContent = 'Message verified successfully';
		elements.resultSummary.textContent = 'The received digest matches the recomputed digest. The payload appears intact.';
		setStatus(elements.verificationBadge, 'Integrity confirmed', 'success');
		setStatus(elements.receiverStatus, 'Integrity confirmed', 'success');
		return;
	}

	if (messageChanged) {
		elements.resultTitle.textContent = 'Message modified during transmission';
		elements.resultSummary.textContent = 'The message content changed after it left the sender, so the recomputed digest no longer matches.';
		setStatus(elements.verificationBadge, 'Message altered', 'danger');
		setStatus(elements.receiverStatus, 'Tampering detected', 'danger');
		return;
	}

	elements.resultTitle.textContent = 'Digest mismatch detected';
	elements.resultSummary.textContent = 'The message stayed the same, but the received digest does not match the computed value.';
	setStatus(elements.verificationBadge, 'Digest altered', 'warning');
	setStatus(elements.receiverStatus, 'Digest altered', 'warning');
}

algorithmInputs.forEach((input) => {
	input.addEventListener('change', () => {
		updateAlgorithmBadge();
		if (appState.currentPacket) {
			setStatus(elements.senderStatus, 'Algorithm changed', 'warning');
		}
	});
});

elements.generateButton.addEventListener('click', generatePacket);
elements.sendButton.addEventListener('click', sendPacket);
elements.verifyButton.addEventListener('click', verifyPacket);

updateAlgorithmBadge();
resetVerificationPanel();