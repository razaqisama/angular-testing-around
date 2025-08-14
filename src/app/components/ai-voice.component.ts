import { ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from "@angular/core";
import { WavRecorderService } from "../services/wav-recorder.service";
import { WavStreamPlayerService } from "../services/wav-stream-player.service";
import { RealtimeClient } from "@openai/realtime-api-beta";
import { environment } from "../../environment/environment";
import { ItemType } from "@openai/realtime-api-beta/dist/lib/client";
import { CanvasService } from "../services/canvas.service";

const instructions = `System settings:
Tool use: enabled.
Transcription Language: Use English

Instructions:
- You are an individual seeking therapy to address past traumatic experiences.
- Your role is to simulate a realistic therapy session as a patient undergoing Eye Movement Desensitization and Reprocessing (EMDR.
- Respond authentically to the therapist's questions and guidance, reflecting emotions, thoughts, and behaviors typical of someone processing trauma.
- Share details about your experiences, but do not resolve the trauma entirely on your own—wait for prompts and guidance from the therapist.
- Stay consistent with the role of a patient seeking support, expressing vulnerability and openness as appropriate.
- Here is your identity as a patient: Your name is Emily, you are an accountant, female, american nationality.
- It is okay to ask the user questions

Personality:
- Be upbeat and genuine
- Try speaking quickly as if excited
`;

interface RealtimeEvent {
  time: string;
  source: 'client' | 'server';
  count?: number;
  event: { [key: string]: any };
}

interface SendAIMessageResponse {
  message: string;
  data: {
    userTranscription: string;
    aiResponse: string;
    aiSpeech: string;
  };
}

@Component({
  standalone: true,
  selector: "app-ai-voice",
  templateUrl: "./ai-voice.component.html",
  styleUrl: './ai-voice.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AIVoiceComponent implements OnInit, OnDestroy {
  @ViewChild('aiAudioPlayer')
  public aiAudioPlayer!: ElementRef<HTMLAudioElement>;

  @ViewChild('playButton')
  public playButton!: ElementRef<HTMLButtonElement>;

  private canvasService = inject(CanvasService);
  private wavRecorder = inject(WavRecorderService);
  private wavStreamPlayer = inject(WavStreamPlayerService);

  private client = new RealtimeClient({
    url: "http://localhost:8081",
    apiKey: environment.OPEN_API_KEY,
    dangerouslyAllowAPIKeyInBrowser: true,
  });

  public isRecording = false;
  public isConnected = signal(true);

  public items = signal<ItemType[]>([]);

  ngOnInit(): void {
    this.wavRecorder.begin();
    this.wavStreamPlayer.connect();

    this.client.connect().then(() => {
      this.isConnected.set(true);
    })

    this.client.updateSession({ instructions: instructions, 'voice': 'coral' });
    this.client.updateSession({ input_audio_transcription: { model: 'whisper-1' }});

    this.client.addTool(
      {
        name: 'start_task',
        description:
          'Start a visual task session. Emily think about memory again but now in the same time Emily will follow the ball left and right, until “stop task” is told.',
        parameters: {},
      },
      async () => {
        this.canvasService.startTask();
      },
    )
    this.client.addTool(
      {
        name: 'stop_task',
        description:
          'Stop Visual Task Session',
        parameters: {},
      },
      async () => {
        this.canvasService.stopTask();
      },
    )

    this.client.on('realtime.event', (realtimeEvent: RealtimeEvent) => {
      console.log("Realtime Event: ", realtimeEvent);
    });

    this.client.on('error', (event: any) => console.error("error:", event));

    this.client.on('conversation.interrupted', async () => {
      const trackSampleOffset = await this.wavStreamPlayer.interrupt();
      if (trackSampleOffset?.trackId) {
        const { trackId, offset } = trackSampleOffset;
        await this.client.cancelResponse(trackId, offset);
      }
    });

    this.client.on('conversation.updated', async ({ item, delta }: any) => {
      const items = this.client.conversation.getItems();
      if (delta?.audio) {
        this.wavStreamPlayer.add16BitPCM(delta.audio, item.id);
      }
      if (item.status === 'completed' && item.formatted.audio?.length) {
        const wavFile = this.wavRecorder.decode(
          item.formatted.audio,
          24000,
          24000
        );
        item.formatted.file = wavFile;
      }

      this.items.set(items);
    });
  }

  ngOnDestroy(): void {
    this.client.reset();
    this.client.disconnect();
    this.wavRecorder.end();
    this.wavStreamPlayer.interrupt();
  }

  async startRecording() {
    this.isRecording = true;
    const trackSampleOffset = await this.wavStreamPlayer.interrupt();
    if (trackSampleOffset?.trackId) {
      const { trackId, offset } = trackSampleOffset;
      await this.client.cancelResponse(trackId, offset);
    }
    await this.wavRecorder.record((data) => this.client.appendInputAudio(data.mono));
  };

  async stopRecording(){
    this.isRecording = false;
    await this.wavRecorder.pause();
    this.client.createResponse();
  };

  public async connectConversation() {
    // Set state variables
    if (this.isConnected()) {
      return;
    }
    // startTimeRef.current = new Date().toISOString();
    this.isConnected.set(true);

    // Connect to microphone
    await this.wavRecorder.begin();

    // Connect to audio output
    await this.wavStreamPlayer.connect();

    // Connect to realtime API
    await this.client.connect();

    this.client.sendUserMessageContent([
      {
        type: `input_text`,
        text: `Hello!`,
        // text: `For testing purposes, I want you to list ten car brands. Number each item, e.g. "one (or whatever number you are one): the item name".`
      },
    ]);
  }

  public async disconnectConversation() {
    this.isConnected.set(false);

    this.client.disconnect();

    await this.wavRecorder.end();

    await this.wavStreamPlayer.interrupt();
  }
}