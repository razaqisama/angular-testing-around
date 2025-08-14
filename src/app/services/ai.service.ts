import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

export interface ThreadMessageResponse {
  aiMessage: string;
  aiAudioMessage: string;
  userMessage: string;
}
export interface SendAIMessageResponse {
  message: string;
  data: {
    userTranscription: string;
    aiResponse: string;
    aiSpeech: string;
  };
}
@Injectable({
  providedIn: 'root'
})
export class AiService {
  constructor(private http: HttpClient) {}
  
  public sendAIMessage(sendAIPayload: {
    threadId: string;
    assistantId: string;
    audioBlob: Blob;
  }): Observable<any> {
    const { threadId, assistantId, audioBlob } = sendAIPayload;

    const audioFile = new File([audioBlob], 'audio.mp3', {
      type: 'audio/mp3'
    });

    const formData: FormData = new FormData();
    formData.append('file', audioFile);
    formData.append('clientId', assistantId);
    formData.append('threadId', threadId);

    return this.http
      .post<string>(
        "https://6eaecyuevi.execute-api.us-east-1.amazonaws.com/" + 'session/echo/message/send',
        formData
      )
      .pipe(map((res: string) => res));
  }
}
