import '../../components/Video.ts';
import '../../components/StreamInfoBox.ts';
import '../../components/BackButton.ts';
import '../../components/ViewLayout.ts';
import '../../components/MutedSegmentsBox.ts';
import { Task } from '@lit/task';
import { css, html } from 'lit';
import { property, query } from 'lit/decorators.js';
import type { Video } from '../../components/Video.ts';
import { Component } from '../../litutil/Component.ts';
import { fetchStream, type StreamInfo } from '../../services/streams.ts';

export class VideoView extends Component {
	static styles = css`
		.status-wrapper {
			display: flex;
			justify-content: center;
			align-items: center;
			width: 100%;
			height: 100%;
			font-size: 1.5rem;
			text-align: center;
		}

		::part(view) {
			max-width: 1200px;
		}
	`;

	@property({ attribute: false })
	streamId: string | null = null;

	@query('lb-video')
	videoElement?: Video;

	startAtSeconds: number | null = null;

	private _streamTask = new Task(this, {
		args: () => [this.streamId],
		task: async ([streamId]) => {
			if (!streamId) {
				return null;
			}
			return fetchStream(streamId);
		},
	});

	connectedCallback(): void {
		super.connectedCallback();
		const urlParams = new URLSearchParams(window.location.search);
		const timeParam = urlParams.get('t');
		const parsedTime = timeParam ? parseInt(timeParam, 10) : NaN;
		this.startAtSeconds = Number.isFinite(parsedTime) ? parsedTime : null;
	}

	getCurrentTime() {
		if (this.videoElement) {
			return this.videoElement.currentTime;
		}
		return 0;
	}

	onJumpToSegment(event: CustomEvent<{ startSeconds: number }>) {
		const { startSeconds } = event.detail;
		const targetSeconds = Math.max(0, startSeconds - 5); // Jump 5 seconds before the muted segment
		if (this.videoElement) {
			this.videoElement.currentTime = targetSeconds;
		}
	}

	renderView(stream: StreamInfo) {
		const url = `/api/v1/video/${stream.id}/index.m3u8`;

		return html`
			<span slot="title">Watch ${stream.username}'s VOD</span>
			<div class="container video-container">
				<lb-video .title=${stream.title} .hlsSource="${url}" .startAt=${this.startAtSeconds} autoplay></lb-video>
			</div>
			<lb-stream-info-box .stream=${stream} .getCurrentTime=${this.getCurrentTime.bind(this)}></lb-stream-info-box>
			${
				stream.muted_segments.length > 0
					? html`<lb-muted-segments-box .mutedSegments=${stream.muted_segments} @jump-to-segment=${this.onJumpToSegment.bind(this)}></lb-muted-segments-box>`
					: ''
			}
		`;
	}

	render() {
		return html`
			<lb-view-layout show-back-button>
				${this._streamTask.render({
					pending: () =>
						html`<div class="status-wrapper"><p>Loading stream information...</p></div>`,
					complete: (stream: StreamInfo | null) => {
						if (!stream) {
							return html`<div class="status-wrapper"><p>Stream not found.</p></div>`;
						}
						return this.renderView(stream);
					},
					error: e =>
						html`<div class="status-wrapper"><p>Error loading stream information: ${e instanceof Error ? e.message : 'Unknown error'}</p></div>`,
				})}
			</lb-view-layout>
		`;
	}
}

customElements.define('lb-video-view', VideoView);
