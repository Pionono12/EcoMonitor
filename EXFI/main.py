from agente import Agente
from servidor import ServidorTCP
import argparse


parser = argparse.ArgumentParser()

parser.add_argument("--id", type=int, default=1)
parser.add_argument("--puerto", type=int, default=5001)

args = parser.parse_args()

agente = Agente(args.id)

servidor = ServidorTCP(agente, args.puerto)

servidor.iniciar()
